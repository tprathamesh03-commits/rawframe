export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface TextStroke {
  readonly color: string;
  readonly width: number;
}

export type ThumbnailFont = "anton" | "oswald" | "montserrat";

export interface CanvasDimensions {
  readonly width: number;
  readonly height: number;
}

export const CANVAS_DIMENSIONS: CanvasDimensions = {
  width: 1280,
  height: 720,
} as const;

export interface ThumbnailFontOption {
  readonly id: ThumbnailFont;
  readonly label: string;
  readonly family: string;
  readonly cssVariable: string;
  readonly weight: number;
}

export const THUMBNAIL_FONTS: readonly ThumbnailFontOption[] = [
  {
    id: "anton",
    label: "Anton",
    family: "Anton",
    cssVariable: "var(--font-anton)",
    weight: 400,
  },
  {
    id: "oswald",
    label: "Oswald",
    family: "Oswald",
    cssVariable: "var(--font-oswald)",
    weight: 700,
  },
  {
    id: "montserrat",
    label: "Montserrat Black",
    family: "Montserrat",
    cssVariable: "var(--font-montserrat)",
    weight: 900,
  },
] as const;

export interface CanvasState {
  bgUrl: string | null;
  bgBlur: number;
  bgDesaturate: number;
  text: string;
  font: ThumbnailFont;
  textSize: number;
  textColor: string;
  textStroke: TextStroke;
  textShadowBlur: number;
  textShadowOpacity: number;
  textBehindSubject: boolean;
  textPos: Point2D;
  subjectUrl: string | null;
  subjectPos: Point2D;
  subjectScale: number;
  rimLightColor: string;
  rimLightIntensity: number;
  rimLightAngle: number;
  grainOpacity: number;
}

export const DEFAULT_CANVAS_STATE: CanvasState = {
  bgUrl: null,
  bgBlur: 2,
  bgDesaturate: 0.12,
  text: "RAW FRAME",
  font: "anton",
  textSize: 184,
  textColor: "#FFFFFF",
  textStroke: {
    color: "#000000",
    width: 10,
  },
  textShadowBlur: 28,
  textShadowOpacity: 0.78,
  textBehindSubject: true,
  textPos: { x: 640, y: 200 },
  subjectUrl: null,
  subjectPos: { x: 640, y: 455 },
  subjectScale: 0.92,
  rimLightColor: "#3B82F6",
  rimLightIntensity: 0.75,
  rimLightAngle: 225,
  grainOpacity: 0.035,
};
