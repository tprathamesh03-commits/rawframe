import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  generateBackgroundImage,
  resolveGeminiModelForPlan,
  type PlanTier,
} from "@/lib/gemini";
import { CAMERA_PRESETS, buildPresetPrompt, type PresetId } from "@/lib/presets";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";

export const maxDuration = 30;

const MAX_PROMPT_LENGTH = 120;
const COOLDOWN_SECONDS = 10;
const SIGNED_URL_TTL_SECONDS = 60 * 60;
const STORAGE_BUCKET = "backgrounds";

const VALID_PLANS = new Set<PlanTier>(["free", "starter", "pro", "annual"]);

interface GenerateRequestBody {
  presetId?: unknown;
  userPrompt?: unknown;
}

interface DeductCreditRow {
  ok: boolean;
  code: string;
  remaining: number;
  retry_after_seconds: number;
}

function isValidPresetId(value: unknown): value is PresetId {
  return (
    typeof value === "string" &&
    CAMERA_PRESETS.some((preset) => preset.id === value)
  );
}

function normalizePlan(value: unknown): PlanTier {
  if (typeof value === "string" && VALID_PLANS.has(value as PlanTier)) {
    return value as PlanTier;
  }
  return "free";
}

export async function POST(request: Request): Promise<NextResponse> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    !isAdminConfigured()
  ) {
    return NextResponse.json(
      { error: "AI generation is not configured on this server yet." },
      { status: 503 },
    );
  }

  // 1. Authenticate caller via cookie-backed Supabase session (401 for guests).
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Sign in with Google to generate AI backgrounds." },
      { status: 401 },
    );
  }

  // 2. Validate request body (presetId + userPrompt max 120 chars).
  let body: GenerateRequestBody;
  try {
    body = (await request.json()) as GenerateRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  if (!isValidPresetId(body.presetId)) {
    return NextResponse.json(
      { error: "Unknown or missing camera preset." },
      { status: 400 },
    );
  }

  if (typeof body.userPrompt !== "string") {
    return NextResponse.json(
      { error: "Scene prompt must be a string." },
      { status: 400 },
    );
  }

  const trimmedPrompt = body.userPrompt.trim();
  if (!trimmedPrompt) {
    return NextResponse.json(
      { error: "Describe the background scene first." },
      { status: 400 },
    );
  }

  if (trimmedPrompt.length > MAX_PROMPT_LENGTH) {
    return NextResponse.json(
      {
        error: `Scene prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`,
      },
      { status: 400 },
    );
  }

  const preset = CAMERA_PRESETS.find((p) => p.id === body.presetId);
  if (!preset) {
    return NextResponse.json(
      { error: "Unknown camera preset." },
      { status: 400 },
    );
  }

  const adminClient = createAdminClient();

  // 3. Atomically deduct 1 credit with FOR UPDATE row locking + 10s cooldown.
  const { data: deductData, error: deductError } = await adminClient.rpc(
    "deduct_credit",
    {
      p_user_id: user.id,
      p_cooldown_seconds: COOLDOWN_SECONDS,
    },
  );

  if (deductError) {
    return NextResponse.json(
      { error: "Unable to verify credit balance right now." },
      { status: 500 },
    );
  }

  const deductRow = (
    Array.isArray(deductData) ? deductData[0] : deductData
  ) as DeductCreditRow | undefined;

  if (!deductRow || !deductRow.ok) {
    if (deductRow?.code === "rate_limited") {
      const retryAfter = Math.max(1, deductRow.retry_after_seconds || COOLDOWN_SECONDS);
      return NextResponse.json(
        {
          error: `Please wait ${retryAfter}s before generating another background.`,
          remainingCredits: deductRow.remaining,
          retryAfterSeconds: retryAfter,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfter) },
        },
      );
    }

    return NextResponse.json(
      {
        error: "You have no credits remaining. Upgrade your plan for more AI backgrounds.",
        remainingCredits: 0,
      },
      { status: 402 },
    );
  }

  const remainingAfterDeduct = deductRow.remaining;

  // 4. Resolve user plan for model tiering and construct the locked anti-AI prompt.
  const { data: profileRow } = await adminClient
    .from("profiles")
    .select("plan")
    .eq("id", user.id)
    .maybeSingle();

  const plan = normalizePlan(profileRow?.plan);
  const selectedModel = resolveGeminiModelForPlan(plan);
  const finalPrompt = buildPresetPrompt(preset, trimmedPrompt);
  const generationId = randomUUID();

  // 5. Generate image -> upload to private bucket -> log row -> return signed URL.
  //    On any failure, refund credit atomically and log status: 'refunded'.
  try {
    const generated = await generateBackgroundImage({
      finalPrompt,
      plan,
    });

    const storagePath = `${user.id}/${generationId}.${generated.extension}`;

    const { error: uploadError } = await adminClient.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, generated.buffer, {
        contentType: generated.mimeType,
        upsert: false,
        cacheControl: "3600",
      });

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    const { data: signedData, error: signedError } = await adminClient.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);

    if (signedError || !signedData?.signedUrl) {
      throw new Error(
        `Unable to create signed URL: ${signedError?.message ?? "missing url"}`,
      );
    }

    await adminClient.from("generations").insert({
      id: generationId,
      user_id: user.id,
      preset_id: preset.id,
      user_prompt: trimmedPrompt,
      final_prompt: finalPrompt,
      model: generated.model,
      plan,
      storage_path: storagePath,
      status: "completed",
    });

    return NextResponse.json({
      generationId,
      presetId: preset.id,
      signedUrl: signedData.signedUrl,
      storagePath,
      model: generated.model,
      plan,
      remainingCredits: remainingAfterDeduct,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Background generation failed unexpectedly.";

    let refundedBalance = remainingAfterDeduct + 1;
    try {
      const { data: refundData } = await adminClient.rpc("refund_credit", {
        p_user_id: user.id,
      });
      if (typeof refundData === "number") {
        refundedBalance = refundData;
      }
    } catch {
      // Best-effort logging below will still record the failure.
    }

    await adminClient.from("generations").insert({
      id: generationId,
      user_id: user.id,
      preset_id: preset.id,
      user_prompt: trimmedPrompt,
      final_prompt: finalPrompt,
      model: selectedModel,
      plan,
      status: "refunded",
      error_message: message.slice(0, 500),
    });

    return NextResponse.json(
      {
        error: `${message} Your credit was refunded.`,
        refunded: true,
        remainingCredits: refundedBalance,
      },
      { status: 500 },
    );
  }
}
