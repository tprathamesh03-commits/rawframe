"use client";

import { MoreVertical, Moon, Sun } from "lucide-react";
import { useState } from "react";

interface MobileFeedPreviewProps {
  previewDataUrl: string | null;
  headlineText: string;
  timestamp?: string;
}

export function MobileFeedPreview({
  previewDataUrl,
  headlineText,
  timestamp = "12:48",
}: MobileFeedPreviewProps) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const isDark = theme === "dark";

  const cleanHeadline = headlineText.trim() || "RAW FRAME";
  const videoTitle = `How I Shoot ${cleanHeadline} Thumbnails That Actually Click`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Mobile Feed Preview
          </span>
          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted">
            320×180
          </span>
        </div>

        <div
          role="group"
          aria-label="Mobile feed theme"
          className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
        >
          <button
            type="button"
            onClick={() => setTheme("dark")}
            aria-pressed={isDark}
            className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-medium transition-colors ${
              isDark
                ? "bg-[#1a1a1a] text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Moon className="h-3 w-3" aria-hidden="true" />
            <span>Dark</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("light")}
            aria-pressed={!isDark}
            className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[10px] font-medium transition-colors ${
              !isDark
                ? "bg-foreground text-background"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Sun className="h-3 w-3" aria-hidden="true" />
            <span>Light</span>
          </button>
        </div>
      </div>

      <div
        className={`mx-auto w-full max-w-[320px] overflow-hidden rounded-xl border transition-colors ${
          isDark
            ? "border-[#222222] bg-[#0f0f0f] text-[#f1f1f1]"
            : "border-[#e5e5e5] bg-[#ffffff] text-[#0f0f0f]"
        }`}
      >
        {/* Exact 320x180 aspect-video thumbnail slot */}
        <div className="relative h-[180px] w-full overflow-hidden bg-black">
          {previewDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewDataUrl}
              alt="Live YouTube mobile feed thumbnail preview"
              width={320}
              height={180}
              className="h-full w-full object-cover"
              draggable={false}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#0a0a0a] text-[11px] text-muted">
              Syncing preview...
            </div>
          )}

          {/* YouTube bottom-right timestamp badge overlay */}
          <span
            aria-label={`Video duration ${timestamp}`}
            className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-[4px] bg-black/80 px-1.5 py-[2px] font-sans text-[11px] font-semibold leading-tight tracking-tight text-white tabular-nums"
          >
            {timestamp}
          </span>
        </div>

        {/* Miniature YouTube mobile metadata row */}
        <div className="flex items-start gap-2.5 px-3 py-2.5">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
              isDark
                ? "bg-[#272727] text-white"
                : "bg-[#e5e5e5] text-[#0f0f0f]"
            }`}
            aria-hidden="true"
          >
            RF
          </div>

          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[13px] font-medium leading-[1.3]">
              {videoTitle}
            </p>
            <p
              className={`mt-0.5 text-[11px] leading-tight ${
                isDark ? "text-[#aaaaaa]" : "text-[#606060]"
              }`}
            >
              RawFrame Creator · 142K views · 2 hours ago
            </p>
          </div>

          <MoreVertical
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              isDark ? "text-[#aaaaaa]" : "text-[#606060]"
            }`}
            aria-hidden="true"
          />
        </div>
      </div>

      <p className="text-center text-[10px] text-muted">
        Check the bottom-right corner to verify the{" "}
        <span className="font-mono text-foreground">{timestamp}</span> badge
        never covers your text.
      </p>
    </div>
  );
}
