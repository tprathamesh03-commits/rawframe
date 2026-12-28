"use client";

import { Sparkles, X } from "lucide-react";
import { useEffect } from "react";
import { GoogleSignInButton } from "@/components/google-sign-in-button";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-border bg-panel p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in modal"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-[#1a1a1a] hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </div>

        <h2
          id="auth-modal-title"
          className="text-lg font-semibold tracking-tight text-foreground"
        >
          Sign in with Google to get 3 free AI backgrounds
        </h2>

        <p className="mt-2 text-xs leading-relaxed text-muted">
          Keep editing locally for free anytime. Sign in to unlock 3 locked
          Anti-AI DSLR background generations saved privately to your account,
          plus watermark-free 1280×720 exports.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <GoogleSignInButton fullWidth />

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-border bg-background text-xs font-medium text-muted transition-colors hover:text-foreground"
          >
            Continue in Guest Mode
          </button>
        </div>

        <p className="mt-4 text-center text-[10px] text-muted">
          Zero credit card required · Failed generations are auto-refunded.
        </p>
      </div>
    </div>
  );
}
