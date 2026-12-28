import { ArrowRight, Layers, Sparkles } from "lucide-react";
import Link from "next/link";
import { GoogleSignInButton } from "@/components/google-sign-in-button";

export default function HomePage() {
  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground">
      <header className="w-full border-b border-border bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-panel"
              aria-hidden="true"
            >
              <Layers className="h-4 w-4 text-accent" />
            </span>
            <span>RawFrame</span>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/studio"
              className="text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              Open Studio
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-20 sm:py-28">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center text-center">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-border bg-panel px-3.5 py-1.5 text-xs font-medium tracking-wide text-muted">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Anti-AI Hybrid YouTube Thumbnail Studio</span>
          </div>

          <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-6xl">
            Studio-grade thumbnails in 60 seconds that never look like AI slop.
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Real photography, local subject cutouts, depth-layered typography,
            rim lighting, and tactile film grain in a pure 16:9 canvas.
          </p>

          <div className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row sm:items-start">
            <Link
              href="/studio"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-foreground px-6 text-sm font-semibold text-background transition-colors hover:bg-[#E4E4E7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto"
            >
              <span>Launch Studio (Free — No Signup)</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <GoogleSignInButton />
          </div>

          <div className="mt-16 w-full max-w-3xl rounded-xl border border-border bg-panel p-2">
            <div className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-border bg-background">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(59,130,246,0.16),transparent_58%)]"
              />
              <span
                aria-hidden="true"
                className="relative select-none font-display-anton text-[clamp(3.25rem,11vw,7.5rem)] uppercase leading-none tracking-tight text-foreground"
              >
                RAW FRAME
              </span>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 px-4 text-xs text-muted">
                <span className="rounded border border-border bg-panel px-2.5 py-1">
                  1280 × 720
                </span>
                <span className="rounded border border-border bg-panel px-2.5 py-1 font-display-anton tracking-wide text-foreground">
                  Anton
                </span>
                <span className="rounded border border-border bg-panel px-2.5 py-1 font-display-oswald font-bold uppercase tracking-wide text-foreground">
                  Oswald
                </span>
                <span className="rounded border border-border bg-panel px-2.5 py-1 font-display-montserrat font-black uppercase tracking-tight text-foreground">
                  Montserrat
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-xs text-muted">
          <span>RawFrame</span>
          <span>Zero AI slop. Pure creator craft.</span>
        </div>
      </footer>
    </div>
  );
}
