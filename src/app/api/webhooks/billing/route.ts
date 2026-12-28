import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { PlanTier } from "@/lib/gemini";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

interface PlanGrant {
  readonly plan: Exclude<PlanTier, "free">;
  readonly creditsToAdd: number;
}

const PLAN_GRANTS: Record<Exclude<PlanTier, "free">, PlanGrant> = {
  starter: { plan: "starter", creditsToAdd: 30 },
  pro: { plan: "pro", creditsToAdd: 100 },
  // Grant 100/mo on renewal events (switch to 1200 if granting annually upfront).
  annual: { plan: "annual", creditsToAdd: 100 },
};

const SUPPORTED_SUCCESS_EVENTS = new Set([
  "order_created",
  "subscription_created",
  "subscription_payment_success",
  "checkout.session.completed",
  "invoice.paid",
  "payment.captured",
]);

interface NormalizedBillingEvent {
  eventType: string;
  userId: string | null;
  plan: Exclude<PlanTier, "free"> | null;
}

function verifyHmacSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!signatureHeader) return false;

  const providedHex = signatureHeader.replace(/^sha256=/i, "").trim();
  if (!/^[0-9a-f]+$/i.test(providedHex)) return false;

  const expectedHex = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const providedBuf = Buffer.from(providedHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  if (providedBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(providedBuf, expectedBuf);
}

function normalizePlan(value: unknown): Exclude<PlanTier, "free"> | null {
  if (value === "starter" || value === "pro" || value === "annual") {
    return value;
  }
  return null;
}

/**
 * Extracts `{ eventType, userId, plan }` across Lemon Squeezy, Stripe, Razorpay,
 * or a direct internal test payload. Adapt variant/price ID mapping here when
 * connecting your live provider.
 */
function parseBillingPayload(payload: Record<string, unknown>): NormalizedBillingEvent {
  const meta = (payload.meta ?? {}) as Record<string, unknown>;
  const customData = (meta.custom_data ?? {}) as Record<string, unknown>;
  const data = (payload.data ?? {}) as Record<string, unknown>;
  const stripeObject = (data.object ?? {}) as Record<string, unknown>;
  const stripeMeta = (stripeObject.metadata ?? {}) as Record<string, unknown>;

  const eventType = String(
    meta.event_name ?? payload.type ?? payload.event ?? "",
  ).trim();

  const rawUserId =
    customData.user_id ??
    stripeObject.client_reference_id ??
    stripeMeta.user_id ??
    payload.user_id ??
    null;

  const rawPlan =
    customData.plan ??
    stripeMeta.plan ??
    payload.plan ??
    null;

  return {
    eventType,
    userId: typeof rawUserId === "string" && rawUserId.trim() ? rawUserId.trim() : null,
    plan: normalizePlan(rawPlan),
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  const webhookSecret = process.env.BILLING_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !isAdminConfigured()) {
    return NextResponse.json(
      { error: "Billing webhook is not configured." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();

  // Supports Lemon Squeezy (`x-signature`), Razorpay (`x-razorpay-signature`),
  // and generic HMAC headers (`x-billing-signature`).
  // For Stripe's `stripe-signature` timestamped scheme, verify via `stripe.webhooks.constructEvent`.
  const signature =
    request.headers.get("x-signature") ??
    request.headers.get("x-razorpay-signature") ??
    request.headers.get("x-billing-signature");

  if (!verifyHmacSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 },
    );
  }

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const event = parseBillingPayload(parsedBody);

  // Acknowledge non-grant events cleanly so providers do not retry them.
  if (!SUPPORTED_SUCCESS_EVENTS.has(event.eventType)) {
    return NextResponse.json({ ignored: true, eventType: event.eventType });
  }

  if (!event.userId || !event.plan) {
    return NextResponse.json(
      { error: "Webhook payload missing user_id or valid plan tier." },
      { status: 400 },
    );
  }

  const grant = PLAN_GRANTS[event.plan];
  const adminClient = createAdminClient();

  // Atomically update `profiles.plan` and increment `credits.balance`.
  const { data: newBalance, error: rpcError } = await adminClient.rpc(
    "grant_credits",
    {
      p_user_id: event.userId,
      p_credits: grant.creditsToAdd,
      p_plan: grant.plan,
    },
  );

  if (rpcError) {
    return NextResponse.json(
      { error: `Failed to apply credit grant: ${rpcError.message}` },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    userId: event.userId,
    plan: grant.plan,
    creditsAdded: grant.creditsToAdd,
    newBalance,
  });
}
