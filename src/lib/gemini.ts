export type PlanTier = "free" | "starter" | "pro" | "annual";

export interface GenerateBackgroundParams {
  finalPrompt: string;
  plan: PlanTier;
}

export interface GeneratedBackgroundImage {
  buffer: Buffer;
  mimeType: string;
  extension: "png" | "jpg" | "webp";
  model: string;
}

const DEFAULT_FREE_MODEL = "gemini-3.1-flash-lite-image";
const DEFAULT_PAID_MODEL = "gemini-3.1-flash-image";

const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

interface GeminiInlineData {
  mimeType?: string;
  mime_type?: string;
  data?: string;
}

interface GeminiPart {
  text?: string;
  inlineData?: GeminiInlineData;
  inline_data?: GeminiInlineData;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
  error?: {
    message?: string;
    status?: string;
    code?: number;
  };
}

export function resolveGeminiModelForPlan(plan: PlanTier): string {
  if (plan === "free") {
    return process.env.GEMINI_FREE_MODEL?.trim() || DEFAULT_FREE_MODEL;
  }
  return process.env.GEMINI_PAID_MODEL?.trim() || DEFAULT_PAID_MODEL;
}

function mimeToExtension(mimeType: string): "png" | "jpg" | "webp" {
  const normalized = mimeType.toLowerCase();
  if (normalized.includes("png")) return "png";
  if (normalized.includes("webp")) return "webp";
  return "jpg";
}

/**
 * Server-only Gemini image generation wrapper.
 * Routes `free` accounts to Flash-Lite and paid tiers to Flash.
 */
export async function generateBackgroundImage({
  finalPrompt,
  plan,
}: GenerateBackgroundParams): Promise<GeneratedBackgroundImage> {
  if (typeof window !== "undefined") {
    throw new Error(
      "generateBackgroundImage() must only be called on the server.",
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Server is missing GEMINI_API_KEY.");
  }

  const model = resolveGeminiModelForPlan(plan);
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: finalPrompt }],
          },
        ],
        generationConfig: {
          responseModalities: ["IMAGE"],
          imageConfig: {
            aspectRatio: "16:9",
          },
        },
      }),
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "TimeoutError"
        ? "Image generation timed out. Your credit has been refunded."
        : "Unable to reach the Gemini image service.";
    throw new Error(message);
  }

  let payload: GeminiResponse | null = null;
  try {
    payload = (await response.json()) as GeminiResponse;
  } catch {
    throw new Error(
      `Gemini returned an unreadable response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok) {
    const apiMessage = payload?.error?.message?.trim();
    throw new Error(
      apiMessage
        ? `Gemini generation failed: ${apiMessage}`
        : `Gemini generation failed (HTTP ${response.status}).`,
    );
  }

  const blockReason = payload?.promptFeedback?.blockReason;
  if (blockReason) {
    throw new Error(
      `Prompt was blocked by safety filters (${blockReason}). Try a different scene description.`,
    );
  }

  const parts = payload?.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find(
    (part) => part.inlineData?.data || part.inline_data?.data,
  );
  const inline = imagePart?.inlineData ?? imagePart?.inline_data;

  if (!inline?.data) {
    const finishReason = payload?.candidates?.[0]?.finishReason;
    throw new Error(
      finishReason && finishReason !== "STOP"
        ? `Image generation stopped early (${finishReason}).`
        : "Gemini did not return image data.",
    );
  }

  const mimeType = inline.mimeType || inline.mime_type || "image/jpeg";
  const buffer = Buffer.from(inline.data, "base64");

  if (buffer.byteLength === 0) {
    throw new Error("Generated image buffer was empty.");
  }

  return {
    buffer,
    mimeType,
    extension: mimeToExtension(mimeType),
    model,
  };
}
