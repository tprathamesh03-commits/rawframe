"use client";

import { Loader2, Sparkles, Upload, UserSquare2, X } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { SAMPLE_SUBJECT_SILHOUETTE_URL } from "@/lib/presets";

interface UploadCutoutButtonProps {
  subjectUrl: string | null;
  onCutoutReady: (objectUrl: string, label: string) => void;
  onClearSubject: () => void;
}

function formatProgressLabel(key: string): string {
  if (key.includes("fetch")) return "Downloading local model (first run)";
  if (key.includes("compute:inference")) return "Removing background locally...";
  if (key.includes("compute:mask")) return "Refining cutout edges...";
  if (key.includes("encode")) return "Encoding transparent PNG...";
  return "Removing background locally...";
}

export function UploadCutoutButton({
  subjectUrl,
  onCutoutReady,
  onClearSubject,
}: UploadCutoutButtonProps) {
  const cutoutInputRef = useRef<HTMLInputElement>(null);
  const directInputRef = useRef<HTMLInputElement>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("Removing background locally...");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFileUpload(
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please choose a PNG, JPG, or WebP image.");
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);
    setProgress(4);
    setStatusText("Loading local cutout engine...");

    try {
      // Dynamic import strictly inside the upload handler so SSR never touches WASM/window.
      const { removeBackground } = await import("@imgly/background-removal");

      setStatusText("Removing background locally...");
      const resultBlob = await removeBackground(file, {
        output: { format: "image/png", quality: 1 },
        progress: (key: string, current: number, total: number) => {
          setStatusText(formatProgressLabel(key));
          if (total > 0) {
            const pct = Math.min(98, Math.max(6, Math.round((current / total) * 100)));
            setProgress(pct);
          }
        },
      });

      const objectUrl = URL.createObjectURL(resultBlob);
      setProgress(100);
      onCutoutReady(objectUrl, file.name);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Local background removal failed. Try a smaller image or use Direct PNG.",
      );
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  }

  function handleDirectUpload(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please choose a PNG, JPG, or WebP image.");
      return;
    }

    setErrorMessage(null);
    const objectUrl = URL.createObjectURL(file);
    onCutoutReady(objectUrl, file.name);
  }

  function handleLoadDemo(): void {
    setErrorMessage(null);
    onCutoutReady(SAMPLE_SUBJECT_SILHOUETTE_URL, "Demo Silhouette");
  }

  return (
    <div className="flex flex-col gap-2.5">
      <input
        ref={cutoutInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileUpload}
        className="hidden"
        aria-label="Upload subject photo for local background removal"
      />
      <input
        ref={directInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        onChange={handleDirectUpload}
        className="hidden"
        aria-label="Upload transparent PNG cutout directly"
      />

      <button
        type="button"
        disabled={isProcessing}
        onClick={() => cutoutInputRef.current?.click()}
        className="group relative flex h-10 w-full items-center justify-center gap-2 overflow-hidden rounded-lg bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-[#E4E4E7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:cursor-wait disabled:opacity-90"
      >
        {isProcessing ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
            <span>Removing background locally...</span>
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Upload &amp; Cut Out Subject</span>
          </>
        )}
      </button>

      {isProcessing ? (
        <div className="rounded-lg border border-border bg-background p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="text-foreground font-medium truncate pr-2">
              {statusText}
            </span>
            <span className="font-mono text-muted tabular-nums">{progress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1a1a1a]">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1.5 text-[10px] text-muted">
            100% local in your browser — photo never leaves your device.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => directInputRef.current?.click()}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-muted transition-colors hover:border-[#2A2A2A] hover:text-foreground disabled:opacity-50"
        >
          <Upload className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Direct PNG</span>
        </button>

        <button
          type="button"
          disabled={isProcessing}
          onClick={handleLoadDemo}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-muted transition-colors hover:border-[#2A2A2A] hover:text-foreground disabled:opacity-50"
        >
          <UserSquare2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Demo Subject</span>
        </button>
      </div>

      {subjectUrl ? (
        <button
          type="button"
          onClick={onClearSubject}
          className="inline-flex h-7 items-center justify-center gap-1 rounded-md text-[11px] font-medium text-muted transition-colors hover:bg-[#141414] hover:text-red-400"
        >
          <X className="h-3 w-3" aria-hidden="true" />
          <span>Remove subject layer</span>
        </button>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] leading-snug text-red-300"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
