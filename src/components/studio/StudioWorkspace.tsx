"use client";

import dynamic from "next/dynamic";
import { ArrowLeft, Coins, Layers, Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_PRESET,
  type CameraPreset,
  type PresetId,
} from "@/lib/presets";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  DEFAULT_CANVAS_STATE,
  type CanvasState,
  type Point2D,
} from "@/types/studio";
import { AuthModal } from "./AuthModal";
import { ControlPanel } from "./ControlPanel";
import { MobileFeedPreview } from "./MobileFeedPreview";
import { UpgradeModal } from "./UpgradeModal";

const CanvasEditor = dynamic(
  () => import("@/components/studio/CanvasEditor"),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-[#050505] text-xs text-muted">
        <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
        <span>Initializing 1280×720 canvas...</span>
      </div>
    ),
  },
);

function createInitialState(): CanvasState {
  return {
    ...DEFAULT_CANVAS_STATE,
    bgUrl: DEFAULT_PRESET.sampleBgUrl,
    bgBlur: DEFAULT_PRESET.defaults.bgBlur,
    bgDesaturate: DEFAULT_PRESET.defaults.bgDesaturate,
    textColor: DEFAULT_PRESET.defaults.textColor,
    rimLightColor: DEFAULT_PRESET.rimLightColor,
    rimLightIntensity: DEFAULT_PRESET.defaults.rimLightIntensity,
    rimLightAngle: DEFAULT_PRESET.defaults.rimLightAngle,
    grainOpacity: DEFAULT_PRESET.defaults.grainOpacity,
  };
}

export function StudioWorkspace() {
  const [state, setState] = useState<CanvasState>(createInitialState);
  const [activePresetId, setActivePresetId] = useState<PresetId>(
    DEFAULT_PRESET.id,
  );
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const objectUrlsRef = useRef<{ bg: string | null; subject: string | null }>({
    bg: null,
    subject: null,
  });

  // Load Supabase session & live credit balance; defaults cleanly to Guest Mode.
  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    let active = true;
    const supabase = createClient();

    async function loadUserAndCredits(
      nextUserId: string | null,
      nextEmail: string | null,
    ): Promise<void> {
      if (!active) return;
      if (!nextUserId) {
        setIsAuthenticated(false);
        setUserId(null);
        setUserEmail(null);
        setCreditBalance(null);
        return;
      }

      setIsAuthenticated(true);
      setUserId(nextUserId);
      setUserEmail(nextEmail);
      try {
        const { data } = await supabase
          .from("credits")
          .select("balance")
          .eq("user_id", nextUserId)
          .maybeSingle();

        if (active && typeof data?.balance === "number") {
          setCreditBalance(data.balance);
        }
      } catch {
        // Leave credit balance null if schema hasn't been applied yet.
      }
    }

    supabase.auth
      .getUser()
      .then(({ data }) =>
        loadUserAndCredits(data.user?.id ?? null, data.user?.email ?? null),
      )
      .catch(() => {
        if (active) {
          setIsAuthenticated(false);
          setUserId(null);
          setUserEmail(null);
          setCreditBalance(null);
        }
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        void loadUserAndCredits(
          session?.user?.id ?? null,
          session?.user?.email ?? null,
        );
      },
    );

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  // Revoke any remaining blob URLs when unmounting the studio.
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      if (urls.bg) URL.revokeObjectURL(urls.bg);
      if (urls.subject) URL.revokeObjectURL(urls.subject);
    };
  }, []);

  const handleUpdateState = useCallback((patch: Partial<CanvasState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    if (objectUrlsRef.current.bg) {
      URL.revokeObjectURL(objectUrlsRef.current.bg);
      objectUrlsRef.current.bg = null;
    }

    setActivePresetId(preset.id);
    setState((prev) => ({
      ...prev,
      bgUrl: preset.sampleBgUrl,
      bgBlur: preset.defaults.bgBlur,
      bgDesaturate: preset.defaults.bgDesaturate,
      rimLightColor: preset.rimLightColor,
      rimLightIntensity: preset.defaults.rimLightIntensity,
      rimLightAngle: preset.defaults.rimLightAngle,
      textColor: preset.defaults.textColor,
      grainOpacity: preset.defaults.grainOpacity,
    }));
  }, []);

  const handleCustomBackground = useCallback((objectUrl: string) => {
    if (objectUrlsRef.current.bg) {
      URL.revokeObjectURL(objectUrlsRef.current.bg);
    }
    objectUrlsRef.current.bg = objectUrl;
    setState((prev) => ({ ...prev, bgUrl: objectUrl }));
  }, []);

  const handleGeneratedBackground = useCallback((signedUrl: string) => {
    if (objectUrlsRef.current.bg) {
      URL.revokeObjectURL(objectUrlsRef.current.bg);
      objectUrlsRef.current.bg = null;
    }
    setState((prev) => ({ ...prev, bgUrl: signedUrl }));
  }, []);

  const handleCreditBalanceChange = useCallback((balance: number) => {
    setCreditBalance(balance);
  }, []);

  const handleSignOut = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out errors and reset local state cleanly.
    }
    setIsAuthenticated(false);
    setUserId(null);
    setUserEmail(null);
    setCreditBalance(null);
  }, []);

  const handleCutoutReady = useCallback((objectUrl: string) => {
    if (objectUrlsRef.current.subject) {
      URL.revokeObjectURL(objectUrlsRef.current.subject);
    }
    objectUrlsRef.current.subject = objectUrl.startsWith("blob:")
      ? objectUrl
      : null;

    setState((prev) => ({
      ...prev,
      subjectUrl: objectUrl,
      subjectPos: { x: 640, y: 455 },
      subjectScale: 0.92,
    }));
  }, []);

  const handleClearSubject = useCallback(() => {
    if (objectUrlsRef.current.subject) {
      URL.revokeObjectURL(objectUrlsRef.current.subject);
      objectUrlsRef.current.subject = null;
    }
    setState((prev) => ({ ...prev, subjectUrl: null }));
  }, []);

  const handleReset = useCallback(() => {
    if (objectUrlsRef.current.bg) {
      URL.revokeObjectURL(objectUrlsRef.current.bg);
      objectUrlsRef.current.bg = null;
    }
    if (objectUrlsRef.current.subject) {
      URL.revokeObjectURL(objectUrlsRef.current.subject);
      objectUrlsRef.current.subject = null;
    }
    setActivePresetId(DEFAULT_PRESET.id);
    setState(createInitialState());
  }, []);

  const handleTextPosChange = useCallback((textPos: Point2D) => {
    setState((prev) => ({ ...prev, textPos }));
  }, []);

  const handleTextSizeChange = useCallback((textSize: number) => {
    setState((prev) => ({ ...prev, textSize }));
  }, []);

  const handleSubjectTransform = useCallback(
    (subjectPos: Point2D, subjectScale: number) => {
      setState((prev) => ({ ...prev, subjectPos, subjectScale }));
    },
    [],
  );

  const handleToggleTextOrder = useCallback(() => {
    setState((prev) => ({
      ...prev,
      textBehindSubject: !prev.textBehindSubject,
    }));
  }, []);

  const handlePreviewUpdate = useCallback((dataUrl: string) => {
    setPreviewDataUrl(dataUrl);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-panel/95 px-4 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-[#141414] hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Back</span>
          </Link>
          <span className="h-4 w-px bg-border" aria-hidden="true" />
          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>RawFrame Studio</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-foreground tabular-nums">
                <Coins className="h-3 w-3 text-accent" aria-hidden="true" />
                <span>
                  {creditBalance === null
                    ? "…"
                    : `${creditBalance} ${creditBalance === 1 ? "credit" : "credits"}`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setIsUpgradeModalOpen(true)}
                className="inline-flex h-7 items-center rounded-md bg-foreground px-2.5 text-[11px] font-semibold text-background transition-colors hover:bg-[#E4E4E7]"
              >
                Upgrade
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[11px] font-medium text-muted transition-colors hover:text-foreground"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsUpgradeModalOpen(true)}
                className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-muted transition-colors hover:border-[#2c2c2f] hover:text-foreground"
              >
                Upgrade
              </button>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-accent/40 hover:text-foreground"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full bg-accent"
                  aria-hidden="true"
                />
                <span>Guest Mode · Sign in (3 free)</span>
              </button>
            </>
          )}
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Main editor workspace */}
        <main className="flex min-w-0 flex-1 flex-col items-center gap-6 px-4 py-5 sm:px-6 sm:py-6">
          <div className="w-full max-w-[960px]">
            <CanvasEditor
              state={state}
              isAuthenticated={isAuthenticated}
              onTextPosChange={handleTextPosChange}
              onTextSizeChange={handleTextSizeChange}
              onSubjectTransform={handleSubjectTransform}
              onToggleTextOrder={handleToggleTextOrder}
              onPreviewUpdate={handlePreviewUpdate}
            />
          </div>

          <div className="w-full max-w-[960px] rounded-xl border border-border bg-panel p-4 sm:p-5">
            <MobileFeedPreview
              previewDataUrl={previewDataUrl}
              headlineText={state.text}
              timestamp="12:48"
            />
          </div>
        </main>

        {/* Responsive OLED right sidebar */}
        <ControlPanel
          state={state}
          activePresetId={activePresetId}
          isAuthenticated={isAuthenticated}
          creditBalance={creditBalance}
          onRequireAuth={() => setIsAuthModalOpen(true)}
          onOpenUpgrade={() => setIsUpgradeModalOpen(true)}
          onCreditBalanceChange={handleCreditBalanceChange}
          onGeneratedBackground={handleGeneratedBackground}
          onSelectPreset={handleSelectPreset}
          onUpdateState={handleUpdateState}
          onCustomBackground={handleCustomBackground}
          onCutoutReady={handleCutoutReady}
          onClearSubject={handleClearSubject}
          onReset={handleReset}
        />
      </div>

      <AuthModal
        open={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <UpgradeModal
        open={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        userId={userId}
        userEmail={userEmail}
        outOfCredits={creditBalance === 0}
      />
    </div>
  );
}
