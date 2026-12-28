"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface GoogleSignInButtonProps {
  fullWidth?: boolean;
}

export function GoogleSignInButton({
  fullWidth = false,
}: GoogleSignInButtonProps = {}) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSignIn(): Promise<void> {
    setErrorMessage(null);

    if (!isSupabaseConfigured()) {
      setErrorMessage(
        "Google sign-in requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      );
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/studio`,
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setIsLoading(false);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to start Google sign-in.",
      );
      setIsLoading(false);
    }
  }

  return (
    <div
      className={`flex flex-col items-center gap-2 ${
        fullWidth ? "w-full" : "sm:items-start"
      }`}
    >
      <button
        type="button"
        onClick={handleSignIn}
        disabled={isLoading}
        className={`inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-panel px-6 text-sm font-medium text-foreground transition-colors hover:border-[#2A2A2A] hover:bg-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60 ${
          fullWidth ? "" : "sm:w-auto"
        }`}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted" aria-hidden="true" />
        ) : (
          <svg
            className="h-4 w-4 shrink-0"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              fill="#FFFFFF"
              d="M21.35 11.1H12v2.98h5.37c-.23 1.24-.94 2.29-2 2.99v2.48h3.23c1.89-1.74 2.98-4.3 2.98-7.35 0-.7-.06-1.37-.23-2.1Z"
            />
            <path
              fill="#A1A1AA"
              d="M12 22c2.7 0 4.96-.9 6.6-2.45l-3.23-2.48c-.9.6-2.05.96-3.37.96-2.59 0-4.79-1.75-5.57-4.1H3.09v2.56A9.99 9.99 0 0 0 12 22Z"
            />
            <path
              fill="#D4D4D8"
              d="M6.43 13.93a5.98 5.98 0 0 1 0-3.86V7.51H3.09a9.99 9.99 0 0 0 0 8.98l3.34-2.56Z"
            />
            <path
              fill="#FFFFFF"
              d="M12 5.97c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.98 14.7 2 12 2a9.99 9.99 0 0 0-8.91 5.51l3.34 2.56c.78-2.35 2.98-4.1 5.57-4.1Z"
            />
          </svg>
        )}
        <span>{isLoading ? "Connecting..." : "Sign in with Google"}</span>
      </button>
      {errorMessage ? (
        <p role="alert" className="text-xs text-muted max-w-xs text-center sm:text-left">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
