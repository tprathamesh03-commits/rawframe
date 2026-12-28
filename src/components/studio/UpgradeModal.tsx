"use client";

import { ArrowUpRight, Check, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";

export type PricingTierId = "starter" | "pro" | "annual";

interface PricingPlan {
  readonly id: PricingTierId;
  readonly name: string;
  readonly price: string;
  readonly cadence: string;
  readonly subnote?: string;
  readonly badge?: string;
  readonly highlighted?: boolean;
  readonly ctaLabel: string;
  readonly envVarName: string;
  readonly checkoutUrl: string;
  readonly features: readonly string[];
}

const PRICING_PLANS: readonly PricingPlan[] = [
  {
    id: "starter",
    name: "Starter Pack",
    price: "$9",
    cadence: "one-time",
    ctaLabel: "Buy Starter Pack",
    envVarName: "NEXT_PUBLIC_CHECKOUT_STARTER_URL",
    checkoutUrl: process.env.NEXT_PUBLIC_CHECKOUT_STARTER_URL?.trim() || "",
    features: [
      "30 AI Backgrounds",
      "Watermark-free 1280×720 exports",
      "All 5 locked Anti-AI presets",
      "Unlimited local subject cutouts",
    ],
  },
  {
    id: "pro",
    name: "Creator Pro",
    price: "$19",
    cadence: "/month",
    badge: "Most Popular",
    highlighted: true,
    ctaLabel: "Go Creator Pro",
    envVarName: "NEXT_PUBLIC_CHECKOUT_PRO_URL",
    checkoutUrl: process.env.NEXT_PUBLIC_CHECKOUT_PRO_URL?.trim() || "",
    features: [
      "100 AI Backgrounds / month",
      "Priority Gemini Flash image model",
      "Cloud saved projects",
      "Watermark-free 1280×720 exports",
    ],
  },
  {
    id: "annual",
    name: "Annual Pro",
    price: "$149",
    cadence: "/year",
    subnote: "~$12.40/mo",
    badge: "Best Value",
    ctaLabel: "Get Annual Pro",
    envVarName: "NEXT_PUBLIC_CHECKOUT_ANNUAL_URL",
    checkoutUrl: process.env.NEXT_PUBLIC_CHECKOUT_ANNUAL_URL?.trim() || "",
    features: [
      "100 AI Backgrounds / month (1,200/yr)",
      "Priority Gemini Flash image model",
      "Cloud saved projects",
      "Watermark-free 1280×720 exports",
    ],
  },
] as const;

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  userId?: string | null;
  userEmail?: string | null;
  outOfCredits?: boolean;
}

function buildCheckoutHref(
  baseUrl: string,
  planId: PricingTierId,
  userId?: string | null,
  userEmail?: string | null,
): string {
  try {
    const url = new URL(baseUrl);
    if (userId) {
      // Compatible with Stripe Payment Links (client_reference_id) and Lemon Squeezy (checkout[custom][user_id]).
      url.searchParams.set("client_reference_id", userId);
      url.searchParams.set("checkout[custom][user_id]", userId);
    }
    url.searchParams.set("checkout[custom][plan]", planId);
    if (userEmail) {
      url.searchParams.set("prefilled_email", userEmail);
      url.searchParams.set("checkout[email]", userEmail);
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}

export function UpgradeModal({
  open,
  onClose,
  userId,
  userEmail,
  outOfCredits = false,
}: UpgradeModalProps) {
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleSelectPlan(plan: PricingPlan): void {
    setNotice(null);

    if (!plan.checkoutUrl) {
      setNotice(
        `Checkout URL not configured yet. Set ${plan.envVarName} in .env.local to your Lemon Squeezy, Stripe, or Razorpay link.`,
      );
      return;
    }

    const href = buildCheckoutHref(
      plan.checkoutUrl,
      plan.id,
      userId,
      userEmail,
    );
    window.open(href, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={onClose}
    >
      <div
        className="relative my-auto w-full max-w-4xl rounded-2xl border border-border bg-panel p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close upgrade modal"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-[#1a1a1a] hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-6 flex flex-col items-start gap-2 pr-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {outOfCredits ? "You're out of AI credits" : "Upgrade RawFrame"}
            </span>
          </div>

          <h2
            id="upgrade-modal-title"
            className="text-2xl font-semibold tracking-tight text-foreground"
          >
            Studio-grade DSLR plates, zero AI slop
          </h2>
          <p className="max-w-xl text-xs leading-relaxed text-muted">
            Local editing, cutouts, and 1280×720 canvas exports stay free.
            Top up credits or go Pro for priority Gemini Flash backgrounds and
            watermark-free exports.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-xl border p-5 transition-colors ${
                plan.highlighted
                  ? "border-accent bg-accent/[0.06]"
                  : "border-border bg-background hover:border-[#2a2a2f]"
              }`}
            >
              {plan.badge ? (
                <span
                  className={`mb-3 inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    plan.highlighted
                      ? "bg-accent text-white"
                      : "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  }`}
                >
                  {plan.badge}
                </span>
              ) : (
                <span className="mb-3 h-[18px]" aria-hidden="true" />
              )}

              <h3 className="text-sm font-semibold text-foreground">
                {plan.name}
              </h3>

              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                  {plan.price}
                </span>
                <span className="text-xs text-muted">{plan.cadence}</span>
              </div>

              <div className="mt-1 min-h-[16px]">
                {plan.subnote ? (
                  <p className="text-[11px] font-medium text-emerald-400">
                    {plan.subnote}
                  </p>
                ) : null}
              </div>

              <ul className="mt-4 flex flex-1 flex-col gap-2.5 border-t border-border pt-4">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 text-xs text-muted"
                  >
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan)}
                className={`mt-6 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                  plan.highlighted
                    ? "bg-accent text-white hover:bg-[#2563EB]"
                    : "bg-foreground text-background hover:bg-[#E4E4E7]"
                }`}
              >
                <span>{plan.ctaLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {notice ? (
          <p
            role="status"
            className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200"
          >
            {notice}
          </p>
        ) : null}

        <p className="mt-5 text-center text-[10px] text-muted">
          Secure checkout via Lemon Squeezy, Stripe, or Razorpay · Failed AI
          generations are automatically refunded.
        </p>
      </div>
    </div>
  );
}
