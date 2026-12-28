"use client";

import {
  Camera,
  Check,
  Coins,
  Copy,
  Film,
  ImagePlus,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  SunMedium,
  Type,
  UserSquare2,
} from "lucide-react";
import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  CAMERA_PRESETS,
  buildPresetPrompt,
  type CameraPreset,
  type PresetId,
} from "@/lib/presets";
import {
  THUMBNAIL_FONTS,
  type CanvasState,
  type ThumbnailFont,
} from "@/types/studio";
import { UploadCutoutButton } from "./UploadCutoutButton";

interface ControlPanelProps {
  state: CanvasState;
  activePresetId: PresetId;
  isAuthenticated: boolean;
  creditBalance: number | null;
  onRequireAuth: () => void;
  onOpenUpgrade: () => void;
  onCreditBalanceChange: (balance: number) => void;
  onGeneratedBackground: (signedUrl: string) => void;
  onSelectPreset: (preset: CameraPreset) => void;
  onUpdateState: (patch: Partial<CanvasState>) => void;
  onCustomBackground: (objectUrl: string) => void;
  onCutoutReady: (objectUrl: string, label: string) => void;
  onClearSubject: () => void;
  onReset: () => void;
}

const TEXT_COLOR_SWATCHES = [
  "#FFFFFF",
  "#FACC15",
  "#22D3EE",
  "#FB923C",
  "#EF4444",
  "#A3E635",
] as const;

const RIM_COLOR_SWATCHES = [
  "#3B82F6",
  "#22D3EE",
  "#F59E0B",
  "#FB923C",
  "#EF4444",
  "#EC4899",
  "#FFFFFF",
] as const;

const ANGLE_QUICK_STOPS = [
  { label: "L", angle: 180 },
  { label: "TL", angle: 225 },
  { label: "T", angle: 270 },
  { label: "TR", angle: 315 },
  { label: "R", angle: 0 },
] as const;

function Section({
  icon,
  title,
  badge,
  children,
}: {
  icon: ReactNode;
  title: string;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-b border-border px-4 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-muted" aria-hidden="true">
            {icon}
          </span>
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
            {title}
          </h2>
        </div>
        {badge ? (
          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted">
            {badge}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function SliderRow({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-muted">{label}</span>
        <span className="font-mono text-foreground tabular-nums">
          {valueLabel}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

interface GenerateBgResponse {
  signedUrl?: string;
  remainingCredits?: number;
  error?: string;
  refunded?: boolean;
}

const MAX_PROMPT_LENGTH = 120;

export function ControlPanel({
  state,
  activePresetId,
  isAuthenticated,
  creditBalance,
  onRequireAuth,
  onOpenUpgrade,
  onCreditBalanceChange,
  onGeneratedBackground,
  onSelectPreset,
  onUpdateState,
  onCustomBackground,
  onCutoutReady,
  onClearSubject,
  onReset,
}: ControlPanelProps) {
  const bgInputRef = useRef<HTMLInputElement>(null);
  const [userPrompt, setUserPrompt] = useState("dark moody studio backdrop");
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generateSuccess, setGenerateSuccess] = useState<string | null>(null);

  const activePreset =
    CAMERA_PRESETS.find((p) => p.id === activePresetId) ?? CAMERA_PRESETS[0];
  const builtPrompt = buildPresetPrompt(activePreset, userPrompt);

  function handleBgFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const objectUrl = URL.createObjectURL(file);
    onCustomBackground(objectUrl);
  }

  async function handleCopyPrompt(): Promise<void> {
    try {
      await navigator.clipboard.writeText(builtPrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  async function handleGenerateAiBackground(): Promise<void> {
    setGenerateError(null);
    setGenerateSuccess(null);

    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }

    if (creditBalance === 0) {
      onOpenUpgrade();
      return;
    }

    const trimmed = userPrompt.trim();
    if (!trimmed) {
      setGenerateError("Describe your background scene first.");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch("/api/generate-bg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presetId: activePresetId,
          userPrompt: trimmed.slice(0, MAX_PROMPT_LENGTH),
        }),
      });

      const payload = (await response.json()) as GenerateBgResponse;

      if (response.status === 401) {
        onRequireAuth();
        return;
      }

      if (typeof payload.remainingCredits === "number") {
        onCreditBalanceChange(payload.remainingCredits);
      }

      if (response.status === 402) {
        onOpenUpgrade();
        return;
      }

      if (!response.ok || !payload.signedUrl) {
        setGenerateError(
          payload.error || "Failed to generate background. Please try again.",
        );
        return;
      }

      if (typeof payload.remainingCredits !== "number" && creditBalance !== null) {
        onCreditBalanceChange(Math.max(0, creditBalance - 1));
      }

      onGeneratedBackground(payload.signedUrl);
      setGenerateSuccess("New DSLR background loaded into Layer 1.");
    } catch {
      setGenerateError("Network error while contacting the generator.");
    } finally {
      setIsGenerating(false);
    }
  }

  // Convert internal bgDesaturate (-1..1) to user-friendly saturation (-100%..+100%).
  const saturationPercent = Math.round(-state.bgDesaturate * 100);

  return (
    <aside className="flex w-full shrink-0 flex-col border-t border-border bg-panel lg:h-[calc(100vh-3.5rem)] lg:w-[368px] lg:overflow-y-auto lg:border-l lg:border-t-0">
      {/* Sidebar header with live credit balance badge */}
      <div className="flex items-center justify-between border-b border-border bg-[#070707] px-4 py-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          Studio Inspector
        </span>
        {isAuthenticated ? (
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
              <Coins className="h-3 w-3 text-accent" aria-hidden="true" />
              <span>
                {creditBalance === null
                  ? "…"
                  : `${creditBalance} ${creditBalance === 1 ? "credit" : "credits"}`}
              </span>
            </span>
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-semibold text-background transition-colors hover:bg-[#E4E4E7]"
            >
              Upgrade
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted transition-colors hover:border-accent/40 hover:text-foreground"
          >
            <Coins className="h-3 w-3 text-accent" aria-hidden="true" />
            <span>Upgrade</span>
          </button>
        )}
      </div>

      {/* 1. Anti-AI Camera Presets */}
      <Section
        icon={<Camera className="h-3.5 w-3.5" />}
        title="Anti-AI Presets"
        badge="5 Locked"
      >
        <div className="grid grid-cols-1 gap-2">
          {CAMERA_PRESETS.map((preset) => {
            const isActive = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`group flex items-center gap-3 rounded-lg border p-2 text-left transition-colors ${
                  isActive
                    ? "border-accent bg-accent/10"
                    : "border-border bg-background hover:border-[#2c2c2f]"
                }`}
              >
                <div
                  className="h-10 w-16 shrink-0 rounded-md border border-white/10"
                  style={{ backgroundImage: preset.cssGradient }}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-foreground">
                      {preset.name}
                    </span>
                    <span className="shrink-0 font-mono text-[9px] text-muted">
                      {preset.badge}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-muted">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Locked Prompt Template Preview + AI Generate action */}
        <div className="mt-1 flex flex-col gap-2 rounded-lg border border-border bg-background p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted">
              Scene Prompt
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-muted tabular-nums">
                {userPrompt.length}/{MAX_PROMPT_LENGTH}
              </span>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-muted transition-colors hover:bg-[#161616] hover:text-foreground"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <input
            type="text"
            value={userPrompt}
            maxLength={MAX_PROMPT_LENGTH}
            onChange={(e) => {
              setUserPrompt(e.target.value);
              if (generateError) setGenerateError(null);
            }}
            placeholder="Describe scene (max 120 chars)..."
            className="h-8 rounded border border-border bg-panel px-2.5 text-[11px] text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
          />

          <p className="line-clamp-3 font-mono text-[10px] leading-relaxed text-muted">
            {builtPrompt}
          </p>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateAiBackground}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-wait disabled:opacity-80"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Generating AI Background...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isAuthenticated
                    ? "Generate AI Background (1 credit)"
                    : "Generate AI Background"}
                </span>
              </>
            )}
          </button>

          {generateError ? (
            <p
              role="alert"
              className="rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-red-300"
            >
              {generateError}
            </p>
          ) : null}

          {generateSuccess ? (
            <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-emerald-300">
              {generateSuccess}
            </p>
          ) : null}
        </div>

        <input
          ref={bgInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleBgFileChange}
          className="hidden"
          aria-label="Upload custom background image"
        />
        <button
          type="button"
          onClick={() => bgInputRef.current?.click()}
          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background text-[11px] font-medium text-muted transition-colors hover:border-[#2c2c2f] hover:text-foreground"
        >
          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Upload Custom Background</span>
        </button>
      </Section>

      {/* 2. Background Layer Controls */}
      <Section
        icon={<Layers className="h-3.5 w-3.5" />}
        title="Background"
        badge="Layer 1"
      >
        <SliderRow
          label="Lens Blur"
          valueLabel={`${state.bgBlur}px`}
          min={0}
          max={24}
          step={0.5}
          value={state.bgBlur}
          onChange={(bgBlur) => onUpdateState({ bgBlur })}
        />
        <SliderRow
          label="Saturation (HSL)"
          valueLabel={`${saturationPercent > 0 ? "+" : ""}${saturationPercent}%`}
          min={-1}
          max={1}
          step={0.05}
          value={-state.bgDesaturate}
          onChange={(sat) => onUpdateState({ bgDesaturate: -sat })}
        />
      </Section>

      {/* 3. Sandwiched Text Layer */}
      <Section
        icon={<Type className="h-3.5 w-3.5" />}
        title="Headline Text"
        badge="Layer 2"
      >
        <input
          type="text"
          value={state.text}
          onChange={(e) => onUpdateState({ text: e.target.value })}
          maxLength={28}
          placeholder="1–3 PUNCHY WORDS"
          className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-semibold uppercase tracking-wide text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
        />

        {/* Render Order Toggle */}
        <button
          type="button"
          onClick={() =>
            onUpdateState({ textBehindSubject: !state.textBehindSubject })
          }
          className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-medium transition-colors ${
            state.textBehindSubject
              ? "border-accent/40 bg-accent/10 text-foreground"
              : "border-border bg-background text-muted hover:text-foreground"
          }`}
        >
          <span>Text Behind Subject</span>
          <span
            className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
              state.textBehindSubject ? "bg-accent justify-end" : "bg-[#27272a] justify-start"
            }`}
            aria-hidden="true"
          >
            <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
          </span>
        </button>

        {/* Font selector */}
        <div className="grid grid-cols-3 gap-1.5">
          {THUMBNAIL_FONTS.map((font) => {
            const isActive = font.id === state.font;
            const fontClass =
              font.id === "anton"
                ? "font-display-anton"
                : font.id === "oswald"
                  ? "font-display-oswald font-bold"
                  : "font-display-montserrat font-black";
            return (
              <button
                key={font.id}
                type="button"
                onClick={() =>
                  onUpdateState({ font: font.id as ThumbnailFont })
                }
                className={`flex h-9 items-center justify-center rounded-md border px-1.5 text-[11px] uppercase tracking-wide transition-colors ${fontClass} ${
                  isActive
                    ? "border-accent bg-accent/15 text-foreground"
                    : "border-border bg-background text-muted hover:text-foreground"
                }`}
              >
                {font.id === "montserrat" ? "Mont." : font.label}
              </button>
            );
          })}
        </div>

        {/* Text color swatches + custom picker */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted">Fill Color</span>
          <div className="flex items-center gap-1.5">
            {TEXT_COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Set text color to ${hex}`}
                onClick={() => onUpdateState({ textColor: hex })}
                className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                  state.textColor.toUpperCase() === hex
                    ? "border-white ring-2 ring-accent/60"
                    : "border-white/20"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom text fill color"
              value={state.textColor}
              onChange={(e) => onUpdateState({ textColor: e.target.value })}
              className="h-5 w-6 cursor-pointer rounded border border-border bg-transparent p-0"
            />
          </div>
        </div>

        <SliderRow
          label="Font Size"
          valueLabel={`${state.textSize}px`}
          min={64}
          max={320}
          step={2}
          value={state.textSize}
          onChange={(textSize) => onUpdateState({ textSize })}
        />

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <SliderRow
              label="Stroke Width"
              valueLabel={`${state.textStroke.width}px`}
              min={0}
              max={28}
              step={1}
              value={state.textStroke.width}
              onChange={(width) =>
                onUpdateState({
                  textStroke: { ...state.textStroke, width },
                })
              }
            />
          </div>
          <input
            type="color"
            aria-label="Stroke color"
            value={state.textStroke.color}
            onChange={(e) =>
              onUpdateState({
                textStroke: { ...state.textStroke, color: e.target.value },
              })
            }
            className="mt-4 h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
          />
        </div>

        <SliderRow
          label="Drop Shadow Blur"
          valueLabel={`${state.textShadowBlur}px`}
          min={0}
          max={60}
          step={2}
          value={state.textShadowBlur}
          onChange={(textShadowBlur) => onUpdateState({ textShadowBlur })}
        />

        <SliderRow
          label="Drop Shadow Opacity"
          valueLabel={`${Math.round(state.textShadowOpacity * 100)}%`}
          min={0}
          max={1}
          step={0.05}
          value={state.textShadowOpacity}
          onChange={(textShadowOpacity) => onUpdateState({ textShadowOpacity })}
        />
      </Section>

      {/* 4. Foreground Subject & Directional Rim Light */}
      <Section
        icon={<UserSquare2 className="h-3.5 w-3.5" />}
        title="Subject & Rim Light"
        badge="Layer 3"
      >
        <UploadCutoutButton
          subjectUrl={state.subjectUrl}
          onCutoutReady={onCutoutReady}
          onClearSubject={onClearSubject}
        />

        <SliderRow
          label="Subject Scale"
          valueLabel={`${Math.round(state.subjectScale * 100)}%`}
          min={0.25}
          max={2.4}
          step={0.02}
          value={state.subjectScale}
          onChange={(subjectScale) => onUpdateState({ subjectScale })}
        />

        <div className="mt-1 flex flex-col gap-2.5 rounded-lg border border-border bg-background p-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
              <SunMedium className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Directional Rim-Light</span>
            </div>
            <input
              type="color"
              aria-label="Rim light color"
              value={state.rimLightColor}
              onChange={(e) => onUpdateState({ rimLightColor: e.target.value })}
              className="h-5 w-6 cursor-pointer rounded border border-border bg-transparent p-0"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {RIM_COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Set rim light to ${hex}`}
                onClick={() => onUpdateState({ rimLightColor: hex })}
                className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                  state.rimLightColor.toUpperCase() === hex
                    ? "border-white ring-2 ring-accent/60"
                    : "border-white/20"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          <SliderRow
            label="Rim Intensity"
            valueLabel={`${Math.round(state.rimLightIntensity * 100)}%`}
            min={0}
            max={1}
            step={0.02}
            value={state.rimLightIntensity}
            onChange={(rimLightIntensity) =>
              onUpdateState({ rimLightIntensity })
            }
          />

          <div className="flex flex-col gap-1.5">
            <SliderRow
              label="Light Angle"
              valueLabel={`${state.rimLightAngle}°`}
              min={0}
              max={360}
              step={5}
              value={state.rimLightAngle}
              onChange={(rimLightAngle) => onUpdateState({ rimLightAngle })}
            />
            <div className="grid grid-cols-5 gap-1">
              {ANGLE_QUICK_STOPS.map((stop) => (
                <button
                  key={stop.label}
                  type="button"
                  onClick={() => onUpdateState({ rimLightAngle: stop.angle })}
                  className={`h-6 rounded border font-mono text-[10px] transition-colors ${
                    state.rimLightAngle === stop.angle
                      ? "border-accent bg-accent/15 text-foreground"
                      : "border-border bg-panel text-muted hover:text-foreground"
                  }`}
                >
                  {stop.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      {/* 5. Unified Film Grain Overlay */}
      <Section
        icon={<Film className="h-3.5 w-3.5" />}
        title="Unified Film Grain"
        badge="0–6%"
      >
        <SliderRow
          label="Analog Grain Opacity"
          valueLabel={`${(state.grainOpacity * 100).toFixed(1)}%`}
          min={0}
          max={0.06}
          step={0.005}
          value={state.grainOpacity}
          onChange={(grainOpacity) => onUpdateState({ grainOpacity })}
        />
        <p className="text-[10px] leading-relaxed text-muted">
          Applied uniformly above background, text, and subject to blend
          elements into one cohesive DSLR frame.
        </p>
      </Section>

      {/* Footer reset action */}
      <div className="mt-auto px-4 py-4">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-xs font-medium text-muted transition-colors hover:border-[#2c2c2f] hover:text-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Studio Canvas</span>
        </button>
      </div>
    </aside>
  );
}
