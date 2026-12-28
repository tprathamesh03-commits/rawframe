"use client";

import Konva from "konva";
import { Download, Grid3X3, Layers, Loader2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text as KonvaText,
  Transformer,
} from "react-konva";
import {
  CANVAS_DIMENSIONS,
  THUMBNAIL_FONTS,
  type CanvasState,
  type Point2D,
} from "@/types/studio";

type SelectableNode = "text" | "subject" | null;

export interface CanvasEditorProps {
  state: CanvasState;
  isAuthenticated: boolean;
  onTextPosChange: (pos: Point2D) => void;
  onTextSizeChange: (size: number) => void;
  onSubjectTransform: (pos: Point2D, scale: number) => void;
  onToggleTextOrder: () => void;
  onPreviewUpdate: (dataUrl: string) => void;
}

const LOGICAL_WIDTH = CANVAS_DIMENSIONS.width;
const LOGICAL_HEIGHT = CANVAS_DIMENSIONS.height;

function createGrainCanvas(): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(size, size);
  const data = imageData.data;

  // Deterministic pseudo-random monochrome film grain tile.
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const value = Math.floor(nextRand() * 255);
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function useLoadedImage(url: string | null): HTMLImageElement | null {
  const [loaded, setLoaded] = useState<{
    url: string;
    image: HTMLImageElement;
  } | null>(null);

  useEffect(() => {
    if (!url) return;

    let cancelled = false;
    const img = new window.Image();

    if (/^https?:\/\//i.test(url)) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      if (!cancelled && img.naturalWidth > 0) {
        setLoaded({ url, image: img });
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setLoaded(null);
      }
    };
    img.src = url;

    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url || !loaded || loaded.url !== url) {
    return null;
  }
  return loaded.image;
}

function computeCoverRect(
  imgWidth: number,
  imgHeight: number,
  targetWidth: number,
  targetHeight: number,
): { x: number; y: number; width: number; height: number } {
  const imgRatio = imgWidth / imgHeight;
  const targetRatio = targetWidth / targetHeight;

  if (imgRatio > targetRatio) {
    const height = targetHeight;
    const width = height * imgRatio;
    return { x: (targetWidth - width) / 2, y: 0, width, height };
  }

  const width = targetWidth;
  const height = width / imgRatio;
  return { x: 0, y: (targetHeight - height) / 2, width, height };
}

function computeSubjectBaseSize(
  imgWidth: number,
  imgHeight: number,
): { width: number; height: number } {
  const maxHeight = LOGICAL_HEIGHT * 0.92;
  const maxWidth = LOGICAL_WIDTH * 0.68;
  const ratio = Math.min(maxWidth / imgWidth, maxHeight / imgHeight);
  return {
    width: Math.round(imgWidth * ratio),
    height: Math.round(imgHeight * ratio),
  };
}

export default function CanvasEditor({
  state,
  isAuthenticated,
  onTextPosChange,
  onTextSizeChange,
  onSubjectTransform,
  onToggleTextOrder,
  onPreviewUpdate,
}: CanvasEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const bgImageRef = useRef<Konva.Image>(null);
  const contentLayerRef = useRef<Konva.Layer>(null);
  const textRef = useRef<Konva.Text>(null);
  const subjectRef = useRef<Konva.Image>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const guidesLayerRef = useRef<Konva.Layer>(null);
  const previewTimerRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);

  const [displayScale, setDisplayScale] = useState(0.65);
  const [selected, setSelected] = useState<SelectableNode>(null);
  const [showGuides, setShowGuides] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [fontsVersion, setFontsVersion] = useState(0);

  const bgImage = useLoadedImage(state.bgUrl);
  const subjectImage = useLoadedImage(state.subjectUrl);

  const grainCanvas = useMemo(() => createGrainCanvas(), []);

  const selectedFontOption = useMemo(
    () =>
      THUMBNAIL_FONTS.find((option) => option.id === state.font) ??
      THUMBNAIL_FONTS[0],
    [state.font],
  );

  // Resolve next/font/google hashed font-family from the root CSS variable for accurate canvas rendering.
  const resolvedFontFamily = useMemo(() => {
    if (typeof window === "undefined") return selectedFontOption.family;
    const match = selectedFontOption.cssVariable.match(/var\((--[^)]+)\)/);
    if (!match) return selectedFontOption.family;
    const computed = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(match[1])
      .trim();
    return computed || selectedFontOption.family;
  }, [selectedFontOption]);

  // Measure container width and compute CSS scale to fit exact 1280x720 logical stage cleanly.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        const nextScale = Math.min(1, rect.width / LOGICAL_WIDTH);
        setDisplayScale(nextScale);
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Trigger a crisp redraw once web fonts (Anton / Oswald / Montserrat) finish loading.
  useEffect(() => {
    let active = true;
    if (typeof document !== "undefined" && document.fonts) {
      document.fonts.ready.then(() => {
        if (active) {
          setFontsVersion((v) => v + 1);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [state.font]);

  // Apply Konva.Filters.Blur & Konva.Filters.HSL to the background image and refresh cache.
  const bgRect = useMemo(() => {
    if (!bgImage) {
      return { x: 0, y: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT };
    }
    return computeCoverRect(
      bgImage.naturalWidth,
      bgImage.naturalHeight,
      LOGICAL_WIDTH,
      LOGICAL_HEIGHT,
    );
  }, [bgImage]);

  useEffect(() => {
    const node = bgImageRef.current;
    if (!node || !bgImage) return;

    node.clearCache();
    node.cache({
      x: 0,
      y: 0,
      width: Math.ceil(bgRect.width),
      height: Math.ceil(bgRect.height),
      pixelRatio: 1,
    });
    node.getLayer()?.batchDraw();
  }, [bgImage, bgRect.width, bgRect.height, state.bgBlur, state.bgDesaturate]);

  // Compute subject dimensions & directional rim-light shadow offsets from angle + intensity.
  const subjectSize = useMemo(() => {
    if (!subjectImage) return { width: 0, height: 0 };
    return computeSubjectBaseSize(
      subjectImage.naturalWidth,
      subjectImage.naturalHeight,
    );
  }, [subjectImage]);

  const rimLight = useMemo(() => {
    const clamped = Math.max(0, Math.min(1, state.rimLightIntensity));
    const radians = (state.rimLightAngle * Math.PI) / 180;
    const distance = 6 + clamped * 16;
    return {
      color: state.rimLightColor,
      opacity: clamped,
      blur: 6 + clamped * 32,
      offsetX: Math.cos(radians) * distance,
      offsetY: Math.sin(radians) * distance,
    };
  }, [state.rimLightAngle, state.rimLightColor, state.rimLightIntensity]);

  // Keep center offset synchronized on Text node so drag/scale behaves around its center.
  useEffect(() => {
    const textNode = textRef.current;
    if (!textNode) return;
    textNode.offsetX(textNode.width() / 2);
    textNode.offsetY(textNode.height() / 2);
    textNode.getLayer()?.batchDraw();
  }, [state.text, state.font, state.textSize, fontsVersion]);

  // Swap render order of Text and Subject instantly when textBehindSubject toggles.
  useEffect(() => {
    const layer = contentLayerRef.current;
    const textNode = textRef.current;
    const subjectNode = subjectRef.current;
    const transformer = transformerRef.current;
    if (!layer) return;

    if (state.textBehindSubject) {
      textNode?.moveToBottom();
      subjectNode?.moveToTop();
    } else {
      subjectNode?.moveToBottom();
      textNode?.moveToTop();
    }
    transformer?.moveToTop();
    layer.batchDraw();
  }, [state.textBehindSubject, subjectImage, fontsVersion]);

  // Attach Transformer to the currently selected node.
  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;

    let target: Konva.Node | null = null;
    if (selected === "text") target = textRef.current;
    if (selected === "subject") target = subjectRef.current;

    if (target) {
      transformer.nodes([target]);
    } else {
      transformer.nodes([]);
    }
    transformer.getLayer()?.batchDraw();
  }, [selected, subjectImage, state.textBehindSubject]);

  // Capture a clean 1280x720 snapshot with Transformer handles & non-exported guides hidden.
  const captureStageDataUrl = useCallback((): string | null => {
    const stage = stageRef.current;
    if (!stage) return null;

    const transformer = transformerRef.current;
    const guides = guidesLayerRef.current;

    const prevTransformerVisible = transformer?.visible() ?? false;
    const prevGuidesVisible = guides?.visible() ?? false;

    transformer?.visible(false);
    guides?.visible(false);
    stage.draw();

    const dataUrl = stage.toDataURL({
      mimeType: "image/png",
      pixelRatio: 1,
    });

    transformer?.visible(prevTransformerVisible);
    guides?.visible(prevGuidesVisible);
    stage.draw();

    return dataUrl;
  }, []);

  // Debounced ~300ms sync to MobileFeedPreview so dragging stays silky smooth at 60fps.
  const schedulePreviewSync = useCallback(() => {
    if (isDraggingRef.current) return;

    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
    }

    previewTimerRef.current = window.setTimeout(() => {
      previewTimerRef.current = null;
      const dataUrl = captureStageDataUrl();
      if (dataUrl) {
        onPreviewUpdate(dataUrl);
      }
    }, 300);
  }, [captureStageDataUrl, onPreviewUpdate]);

  useEffect(() => {
    schedulePreviewSync();
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, [
    schedulePreviewSync,
    state,
    bgImage,
    subjectImage,
    fontsVersion,
    isAuthenticated,
  ]);

  function handleExportPng(): void {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const dataUrl = captureStageDataUrl();
      if (!dataUrl) return;

      const slug = (state.text || "rawframe-thumbnail")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const link = document.createElement("a");
      link.download = `${slug || "rawframe"}-1280x720.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsExporting(false);
    }
  }

  function handleStagePointerDown(
    event: Konva.KonvaEventObject<MouseEvent | TouchEvent>,
  ): void {
    if (
      event.target === event.target.getStage() ||
      event.target === bgImageRef.current
    ) {
      setSelected(null);
    }
  }

  const clampedGrain = Math.max(0, Math.min(0.06, state.grainOpacity));
  const displayWidth = Math.round(LOGICAL_WIDTH * displayScale);
  const displayHeight = Math.round(LOGICAL_HEIGHT * displayScale);

  return (
    <div className="flex w-full flex-col gap-3">
      {/* Canvas action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-panel px-2.5 font-mono text-[11px] text-muted">
            1280 × 720
          </span>

          <button
            type="button"
            onClick={onToggleTextOrder}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
              state.textBehindSubject
                ? "border-accent/40 bg-accent/10 text-foreground"
                : "border-border bg-panel text-muted hover:text-foreground"
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>
              {state.textBehindSubject
                ? "Text Behind Subject"
                : "Text In Front"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowGuides((prev) => !prev)}
            aria-pressed={showGuides}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
              showGuides
                ? "border-[#333333] bg-[#161616] text-foreground"
                : "border-border bg-panel text-muted hover:text-foreground"
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Guides</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportPng}
          disabled={isExporting}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-[#E4E4E7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
        >
          {isExporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Export 1280×720 PNG</span>
        </button>
      </div>

      {/* Responsive CSS-scaled Stage viewport */}
      <div
        ref={containerRef}
        className="relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-[#050505] shadow-[0_0_0_1px_rgba(255,255,255,0.03)]"
      >
        <div
          className="relative overflow-hidden bg-black"
          style={{
            width: `${displayWidth}px`,
            height: `${displayHeight}px`,
          }}
        >
          <div
            style={{
              width: `${LOGICAL_WIDTH}px`,
              height: `${LOGICAL_HEIGHT}px`,
              transform: `scale(${displayScale})`,
              transformOrigin: "top left",
            }}
          >
            <Stage
              ref={stageRef}
              width={LOGICAL_WIDTH}
              height={LOGICAL_HEIGHT}
              onMouseDown={handleStagePointerDown}
              onTouchStart={handleStagePointerDown}
            >
              {/* Layer 1: Background with Konva Blur & HSL Saturation */}
              <Layer>
                <Rect
                  x={0}
                  y={0}
                  width={LOGICAL_WIDTH}
                  height={LOGICAL_HEIGHT}
                  fill="#09090b"
                />
                {bgImage ? (
                  <KonvaImage
                    ref={bgImageRef}
                    image={bgImage}
                    x={bgRect.x}
                    y={bgRect.y}
                    width={bgRect.width}
                    height={bgRect.height}
                    filters={[Konva.Filters.Blur, Konva.Filters.HSL]}
                    blurRadius={state.bgBlur}
                    saturation={-state.bgDesaturate}
                  />
                ) : null}
              </Layer>

              {/* Layer 2 & 3: Sandwiched Text + Foreground Subject (instant z-order swap) */}
              <Layer ref={contentLayerRef}>
                <KonvaText
                  ref={textRef}
                  text={state.text || "RAW FRAME"}
                  x={state.textPos.x}
                  y={state.textPos.y}
                  fontFamily={resolvedFontFamily}
                  fontStyle={
                    selectedFontOption.id === "oswald" ? "bold" : "normal"
                  }
                  fontSize={state.textSize}
                  fill={state.textColor}
                  stroke={state.textStroke.color}
                  strokeWidth={state.textStroke.width}
                  lineJoin="round"
                  fillAfterStrokeEnabled={true}
                  letterSpacing={selectedFontOption.id === "anton" ? 2 : -1}
                  align="center"
                  shadowColor="#000000"
                  shadowBlur={state.textShadowBlur}
                  shadowOpacity={state.textShadowOpacity}
                  shadowOffsetX={0}
                  shadowOffsetY={8}
                  draggable
                  onClick={() => setSelected("text")}
                  onTap={() => setSelected("text")}
                  onMouseEnter={(e) => {
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "grab";
                  }}
                  onMouseLeave={(e) => {
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "default";
                  }}
                  onDragStart={(e) => {
                    isDraggingRef.current = true;
                    setSelected("text");
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "grabbing";
                  }}
                  onDragEnd={(e) => {
                    isDraggingRef.current = false;
                    const container = e.target.getStage()?.container();
                    if (container) container.style.cursor = "grab";
                    onTextPosChange({
                      x: Math.round(e.target.x()),
                      y: Math.round(e.target.y()),
                    });
                    schedulePreviewSync();
                  }}
                  onTransformEnd={() => {
                    const node = textRef.current;
                    if (!node) return;
                    const scale = (node.scaleX() + node.scaleY()) / 2;
                    node.scaleX(1);
                    node.scaleY(1);
                    const nextSize = Math.round(
                      Math.max(48, Math.min(360, state.textSize * scale)),
                    );
                    onTextSizeChange(nextSize);
                    onTextPosChange({
                      x: Math.round(node.x()),
                      y: Math.round(node.y()),
                    });
                    schedulePreviewSync();
                  }}
                />

                {subjectImage ? (
                  <KonvaImage
                    ref={subjectRef}
                    image={subjectImage}
                    x={state.subjectPos.x}
                    y={state.subjectPos.y}
                    width={subjectSize.width}
                    height={subjectSize.height}
                    offsetX={subjectSize.width / 2}
                    offsetY={subjectSize.height / 2}
                    scaleX={state.subjectScale}
                    scaleY={state.subjectScale}
                    shadowColor={rimLight.color}
                    shadowBlur={rimLight.blur}
                    shadowOffsetX={rimLight.offsetX}
                    shadowOffsetY={rimLight.offsetY}
                    shadowOpacity={rimLight.opacity}
                    shadowEnabled={rimLight.opacity > 0}
                    shadowForStrokeEnabled={false}
                    draggable
                    onClick={() => setSelected("subject")}
                    onTap={() => setSelected("subject")}
                    onMouseEnter={(e) => {
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "grab";
                    }}
                    onMouseLeave={(e) => {
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "default";
                    }}
                    onDragStart={(e) => {
                      isDraggingRef.current = true;
                      setSelected("subject");
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "grabbing";
                    }}
                    onDragEnd={(e) => {
                      isDraggingRef.current = false;
                      const container = e.target.getStage()?.container();
                      if (container) container.style.cursor = "grab";
                      onSubjectTransform(
                        {
                          x: Math.round(e.target.x()),
                          y: Math.round(e.target.y()),
                        },
                        state.subjectScale,
                      );
                      schedulePreviewSync();
                    }}
                    onTransformEnd={() => {
                      const node = subjectRef.current;
                      if (!node) return;
                      const nextScale = Number(
                        Math.max(
                          0.25,
                          Math.min(2.6, Math.abs(node.scaleX())),
                        ).toFixed(2),
                      );
                      node.scaleX(nextScale);
                      node.scaleY(nextScale);
                      onSubjectTransform(
                        {
                          x: Math.round(node.x()),
                          y: Math.round(node.y()),
                        },
                        nextScale,
                      );
                      schedulePreviewSync();
                    }}
                  />
                ) : null}

                <Transformer
                  ref={transformerRef}
                  rotateEnabled={false}
                  enabledAnchors={[
                    "top-left",
                    "top-right",
                    "bottom-left",
                    "bottom-right",
                  ]}
                  borderStroke="#3B82F6"
                  borderStrokeWidth={2}
                  anchorFill="#FFFFFF"
                  anchorStroke="#3B82F6"
                  anchorSize={12}
                  anchorCornerRadius={3}
                  boundBoxFunc={(oldBox, newBox) => {
                    if (newBox.width < 48 || newBox.height < 28) {
                      return oldBox;
                    }
                    return newBox;
                  }}
                />
              </Layer>

              {/* Top Overlay: Unified Film Grain (0-6%) + optional Guest watermark */}
              <Layer listening={false}>
                <Rect
                  x={0}
                  y={0}
                  width={LOGICAL_WIDTH}
                  height={LOGICAL_HEIGHT}
                  fillPatternImage={
                    grainCanvas as unknown as HTMLImageElement
                  }
                  fillPatternRepeat="repeat"
                  opacity={clampedGrain}
                  listening={false}
                />

                {!isAuthenticated ? (
                  <KonvaText
                    text="RAWFRAME GUEST"
                    x={28}
                    y={LOGICAL_HEIGHT - 44}
                    fontFamily="Inter, sans-serif"
                    fontSize={16}
                    fontStyle="bold"
                    letterSpacing={2}
                    fill="#FFFFFF"
                    opacity={0.36}
                    shadowColor="#000000"
                    shadowBlur={6}
                    shadowOpacity={0.6}
                    listening={false}
                  />
                ) : null}
              </Layer>

              {/* Optional non-exported rule-of-thirds & timestamp safe-zone guides */}
              <Layer ref={guidesLayerRef} visible={showGuides} listening={false}>
                <Line
                  points={[
                    LOGICAL_WIDTH / 3,
                    0,
                    LOGICAL_WIDTH / 3,
                    LOGICAL_HEIGHT,
                  ]}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  dash={[8, 8]}
                  opacity={0.28}
                />
                <Line
                  points={[
                    (LOGICAL_WIDTH * 2) / 3,
                    0,
                    (LOGICAL_WIDTH * 2) / 3,
                    LOGICAL_HEIGHT,
                  ]}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  dash={[8, 8]}
                  opacity={0.28}
                />
                <Line
                  points={[
                    0,
                    LOGICAL_HEIGHT / 3,
                    LOGICAL_WIDTH,
                    LOGICAL_HEIGHT / 3,
                  ]}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  dash={[8, 8]}
                  opacity={0.28}
                />
                <Line
                  points={[
                    0,
                    (LOGICAL_HEIGHT * 2) / 3,
                    LOGICAL_WIDTH,
                    (LOGICAL_HEIGHT * 2) / 3,
                  ]}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  dash={[8, 8]}
                  opacity={0.28}
                />
                {/* YouTube mobile timestamp danger zone */}
                <Rect
                  x={LOGICAL_WIDTH - 220}
                  y={LOGICAL_HEIGHT - 92}
                  width={196}
                  height={68}
                  cornerRadius={10}
                  fill="rgba(239, 68, 68, 0.16)"
                  stroke="rgba(239, 68, 68, 0.72)"
                  strokeWidth={2}
                  dash={[6, 4]}
                />
                <KonvaText
                  text="12:48 SAFE ZONE"
                  x={LOGICAL_WIDTH - 220}
                  y={LOGICAL_HEIGHT - 68}
                  width={196}
                  align="center"
                  fontFamily="Inter, sans-serif"
                  fontSize={16}
                  fontStyle="bold"
                  fill="#FCA5A5"
                />
              </Layer>
            </Stage>
          </div>
        </div>
      </div>

      {/* Subtle interaction hint row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>
          Drag text or subject directly on canvas. Click any layer to resize.
        </span>
        {!isAuthenticated ? (
          <span>
            Guest Mode — 100% local ·{" "}
            <span className="text-foreground">subtle corner watermark</span>
          </span>
        ) : (
          <span>Signed in — watermark-free 1280×720 export</span>
        )}
      </div>
    </div>
  );
}
