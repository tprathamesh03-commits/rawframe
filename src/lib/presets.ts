export type PresetId =
  | "documentary_24mm"
  | "esports_neon"
  | "supercar_outdoor"
  | "dark_tech_desk"
  | "moody_dramatic";

export interface PresetDefaults {
  readonly bgBlur: number;
  readonly bgDesaturate: number;
  readonly rimLightIntensity: number;
  readonly rimLightAngle: number;
  readonly textColor: string;
  readonly grainOpacity: number;
}

export interface CameraPreset {
  readonly id: PresetId;
  readonly name: string;
  readonly badge: string;
  readonly description: string;
  readonly promptTemplate: string;
  readonly rimLightColor: string;
  readonly cssGradient: string;
  readonly sampleBgUrl: string;
  readonly defaults: PresetDefaults;
}

function toSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

const ANTI_AI_GUARDRAILS =
  "NO people, NO text, NO logos, raw 24mm DSLR lens, zero plastic gloss";

const DOCUMENTARY_BG = toSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1c1917"/>
      <stop offset="48%" stop-color="#292524"/>
      <stop offset="100%" stop-color="#0c0a09"/>
    </linearGradient>
    <radialGradient id="window" cx="24%" cy="32%" r="58%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.46"/>
      <stop offset="38%" stop-color="#b45309" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#0c0a09" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="fill" cx="84%" cy="76%" r="52%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#0c0a09" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vig" cx="50%" cy="50%" r="72%">
      <stop offset="55%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.78"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <g opacity="0.22">
    <rect x="70" y="0" width="38" height="720" fill="#0c0a09"/>
    <rect x="330" y="0" width="22" height="720" fill="#0c0a09"/>
    <rect x="760" y="0" width="18" height="720" fill="#0c0a09"/>
    <rect x="980" y="0" width="54" height="720" fill="#0c0a09"/>
    <rect x="0" y="510" width="1280" height="210" fill="#14110f"/>
    <line x1="0" y1="510" x2="1280" y2="510" stroke="#78716c" stroke-opacity="0.45" stroke-width="2"/>
  </g>
  <rect x="118" y="88" width="204" height="330" fill="#fde68a" fill-opacity="0.08"/>
  <rect x="118" y="246" width="204" height="12" fill="#0c0a09" fill-opacity="0.5"/>
  <rect x="216" y="88" width="10" height="330" fill="#0c0a09" fill-opacity="0.5"/>
  <rect width="1280" height="720" fill="url(#window)"/>
  <rect width="1280" height="720" fill="url(#fill)"/>
  <rect width="1280" height="720" fill="url(#vig)"/>
</svg>
`);

const ESPORTS_NEON_BG = toSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#050816"/>
      <stop offset="52%" stop-color="#090d1f"/>
      <stop offset="100%" stop-color="#0d051a"/>
    </linearGradient>
    <radialGradient id="cyan" cx="18%" cy="42%" r="55%">
      <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.58"/>
      <stop offset="45%" stop-color="#0891b2" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#050816" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="magenta" cx="85%" cy="38%" r="55%">
      <stop offset="0%" stop-color="#ec4899" stop-opacity="0.52"/>
      <stop offset="45%" stop-color="#9333ea" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#050816" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="1"/>
    </linearGradient>
    <radialGradient id="vig" cx="50%" cy="50%" r="72%">
      <stop offset="52%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.82"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <g stroke="#38bdf8" stroke-opacity="0.16" stroke-width="1.5">
    <line x1="640" y1="450" x2="0" y2="720"/>
    <line x1="640" y1="450" x2="210" y2="720"/>
    <line x1="640" y1="450" x2="430" y2="720"/>
    <line x1="640" y1="450" x2="640" y2="720"/>
    <line x1="640" y1="450" x2="850" y2="720"/>
    <line x1="640" y1="450" x2="1070" y2="720"/>
    <line x1="640" y1="450" x2="1280" y2="720"/>
    <line x1="0" y1="505" x2="1280" y2="505" stroke-opacity="0.12"/>
    <line x1="0" y1="560" x2="1280" y2="560" stroke-opacity="0.18"/>
    <line x1="0" y1="635" x2="1280" y2="635" stroke-opacity="0.24"/>
  </g>
  <line x1="90" y1="90" x2="360" y2="430" stroke="#22d3ee" stroke-opacity="0.7" stroke-width="5"/>
  <line x1="1190" y1="90" x2="920" y2="430" stroke="#f472b6" stroke-opacity="0.65" stroke-width="5"/>
  <rect x="0" y="450" width="1280" height="270" fill="url(#floor)" fill-opacity="0.35"/>
  <rect width="1280" height="720" fill="url(#cyan)"/>
  <rect width="1280" height="720" fill="url(#magenta)"/>
  <rect width="1280" height="720" fill="url(#vig)"/>
</svg>
`);

const SUPERCAR_OUTDOOR_BG = toSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="44%" stop-color="#1e293b"/>
      <stop offset="72%" stop-color="#7c2d12"/>
      <stop offset="100%" stop-color="#ea580c"/>
    </linearGradient>
    <radialGradient id="sun" cx="76%" cy="56%" r="44%">
      <stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>
      <stop offset="28%" stop-color="#f97316" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#7c2d12" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#18181b"/>
      <stop offset="100%" stop-color="#09090b"/>
    </linearGradient>
    <radialGradient id="vig" cx="50%" cy="50%" r="74%">
      <stop offset="56%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.78"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="465" fill="url(#sky)"/>
  <polygon points="0,465 180,350 380,410 610,320 820,400 1050,335 1280,420 1280,465" fill="#0f172a" fill-opacity="0.78"/>
  <rect width="1280" height="720" fill="url(#sun)"/>
  <rect y="460" width="1280" height="260" fill="url(#asphalt)"/>
  <line x1="0" y1="460" x2="1280" y2="460" stroke="#fb923c" stroke-opacity="0.5" stroke-width="2"/>
  <polygon points="610,460 670,460 765,720 515,720" fill="#f97316" fill-opacity="0.08"/>
  <rect x="632" y="500" width="16" height="42" fill="#e4e4e7" fill-opacity="0.22"/>
  <rect x="626" y="575" width="28" height="64" fill="#e4e4e7" fill-opacity="0.18"/>
  <rect width="1280" height="720" fill="url(#vig)"/>
</svg>
`);

const DARK_TECH_DESK_BG = toSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#05070a"/>
      <stop offset="68%" stop-color="#0c1118"/>
      <stop offset="100%" stop-color="#07090d"/>
    </linearGradient>
    <radialGradient id="monitor" cx="50%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.34"/>
      <stop offset="48%" stop-color="#1d4ed8" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#05070a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="deskLamp" cx="18%" cy="62%" r="40%">
      <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#05070a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vig" cx="50%" cy="50%" r="72%">
      <stop offset="50%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.86"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#wall)"/>
  <g fill="#0f172a" opacity="0.55">
    <rect x="60" y="0" width="26" height="515"/>
    <rect x="116" y="0" width="26" height="515"/>
    <rect x="172" y="0" width="26" height="515"/>
    <rect x="228" y="0" width="26" height="515"/>
    <rect x="1026" y="0" width="26" height="515"/>
    <rect x="1082" y="0" width="26" height="515"/>
    <rect x="1138" y="0" width="26" height="515"/>
    <rect x="1194" y="0" width="26" height="515"/>
  </g>
  <rect x="330" y="180" width="620" height="290" rx="14" fill="#090d14" stroke="#1e293b" stroke-width="3"/>
  <rect x="348" y="198" width="584" height="254" rx="6" fill="#0f172a" fill-opacity="0.72"/>
  <rect x="0" y="515" width="1280" height="205" fill="#090b0f"/>
  <line x1="0" y1="515" x2="1280" y2="515" stroke="#3b82f6" stroke-opacity="0.38" stroke-width="2"/>
  <rect width="1280" height="720" fill="url(#monitor)"/>
  <rect width="1280" height="720" fill="url(#deskLamp)"/>
  <rect width="1280" height="720" fill="url(#vig)"/>
</svg>
`);

const MOODY_DRAMATIC_BG = toSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="base" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0a0707"/>
      <stop offset="55%" stop-color="#170b0b"/>
      <stop offset="100%" stop-color="#050404"/>
    </linearGradient>
    <radialGradient id="crimson" cx="76%" cy="32%" r="58%">
      <stop offset="0%" stop-color="#dc2626" stop-opacity="0.48"/>
      <stop offset="44%" stop-color="#7f1d1d" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#050404" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fecaca" stop-opacity="0.16"/>
      <stop offset="65%" stop-color="#991b1b" stop-opacity="0.04"/>
      <stop offset="100%" stop-color="#050404" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="vig" cx="50%" cy="50%" r="68%">
      <stop offset="44%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.9"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#base)"/>
  <polygon points="180,0 440,0 920,720 460,720" fill="url(#beam)"/>
  <polygon points="560,0 710,0 1120,720 840,720" fill="url(#beam)" opacity="0.65"/>
  <rect width="1280" height="720" fill="url(#crimson)"/>
  <rect width="1280" height="720" fill="url(#vig)"/>
</svg>
`);

export const SAMPLE_SUBJECT_SILHOUETTE_URL = toSvgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 720" width="560" height="720">
  <defs>
    <linearGradient id="body" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1f242c"/>
      <stop offset="42%" stop-color="#111318"/>
      <stop offset="100%" stop-color="#090a0d"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path
    d="M280 86
       C344 86 388 134 388 206
       C388 258 364 300 338 320
       L338 358
       C362 380 426 408 468 438
       C504 464 522 518 528 720
       L32 720
       C38 518 56 464 92 438
       C134 408 198 380 222 358
       L222 320
       C196 300 172 258 172 206
       C172 134 216 86 280 86 Z"
    fill="url(#body)"
  />
  <path
    d="M222 358 C246 396 314 396 338 358"
    fill="none"
    stroke="#ffffff"
    stroke-opacity="0.09"
    stroke-width="3"
  />
  <ellipse cx="242" cy="175" rx="34" ry="52" fill="url(#sheen)" opacity="0.55"/>
</svg>
`);

export const CAMERA_PRESETS: readonly CameraPreset[] = [
  {
    id: "documentary_24mm",
    name: "24mm Documentary",
    badge: "24mm f/2.8",
    description: "Warm window key, gritty matte interior, natural DSLR depth.",
    promptTemplate: `{user_prompt}, candid architectural interior lit by diffused overcast window light, subtle warm tungsten practicals, deep matte shadows, natural film grain, ${ANTI_AI_GUARDRAILS}`,
    rimLightColor: "#F59E0B",
    cssGradient:
      "radial-gradient(circle at 24% 32%, rgba(245,158,11,0.45), transparent 58%), linear-gradient(135deg, #1c1917 0%, #292524 48%, #0c0a09 100%)",
    sampleBgUrl: DOCUMENTARY_BG,
    defaults: {
      bgBlur: 2,
      bgDesaturate: 0.14,
      rimLightIntensity: 0.78,
      rimLightAngle: 215,
      textColor: "#FFFFFF",
      grainOpacity: 0.04,
    },
  },
  {
    id: "esports_neon",
    name: "Neon Esports Studio",
    badge: "24mm f/1.8",
    description: "Split cyan/magenta practical LEDs with dark arena depth.",
    promptTemplate: `{user_prompt}, moody dark esports arena stage with dual cyan and magenta LED strip practical lights, matte acoustic walls, subtle haze, authentic broadcast photography, ${ANTI_AI_GUARDRAILS}`,
    rimLightColor: "#22D3EE",
    cssGradient:
      "radial-gradient(circle at 18% 42%, rgba(6,182,212,0.55), transparent 55%), radial-gradient(circle at 85% 38%, rgba(236,72,153,0.48), transparent 55%), linear-gradient(135deg, #050816 0%, #090d1f 55%, #0d051a 100%)",
    sampleBgUrl: ESPORTS_NEON_BG,
    defaults: {
      bgBlur: 3,
      bgDesaturate: -0.1,
      rimLightIntensity: 0.9,
      rimLightAngle: 200,
      textColor: "#FFFFFF",
      grainOpacity: 0.03,
    },
  },
  {
    id: "supercar_outdoor",
    name: "High-Contrast Outdoor",
    badge: "24mm f/4",
    description: "Golden-hour asphalt horizon with sharp sunlight contrast.",
    promptTemplate: `{user_prompt}, wide-angle open mountain asphalt road at late golden hour, crisp directional sunset backlighting, grounded natural dust and road texture, high dynamic range DSLR photo, ${ANTI_AI_GUARDRAILS}`,
    rimLightColor: "#FB923C",
    cssGradient:
      "radial-gradient(circle at 76% 56%, rgba(249,115,22,0.6), transparent 48%), linear-gradient(180deg, #0f172a 0%, #1e293b 44%, #7c2d12 72%, #18181b 74%, #09090b 100%)",
    sampleBgUrl: SUPERCAR_OUTDOOR_BG,
    defaults: {
      bgBlur: 1,
      bgDesaturate: 0.05,
      rimLightIntensity: 0.85,
      rimLightAngle: 335,
      textColor: "#FFFFFF",
      grainOpacity: 0.035,
    },
  },
  {
    id: "dark_tech_desk",
    name: "Dark Tech Desk",
    badge: "24mm f/2",
    description: "OLED studio slat wall, subtle cobalt monitor spill, clean focus.",
    promptTemplate: `{user_prompt}, minimalist dark creator studio with matte black acoustic wood slats, subtle cool cobalt monitor glow on dark walnut desk, deep clean shadows, editorial product photography, ${ANTI_AI_GUARDRAILS}`,
    rimLightColor: "#3B82F6",
    cssGradient:
      "radial-gradient(circle at 50% 46%, rgba(59,130,246,0.36), transparent 52%), linear-gradient(180deg, #05070a 0%, #0c1118 68%, #07090d 100%)",
    sampleBgUrl: DARK_TECH_DESK_BG,
    defaults: {
      bgBlur: 2,
      bgDesaturate: 0.08,
      rimLightIntensity: 0.78,
      rimLightAngle: 225,
      textColor: "#FFFFFF",
      grainOpacity: 0.03,
    },
  },
  {
    id: "moody_dramatic",
    name: "Moody Dramatic",
    badge: "24mm f/1.4",
    description: "Hard crimson rim beams against deep cinema charcoal.",
    promptTemplate: `{user_prompt}, dramatic low-key cinema studio with angled volumetric tungsten and deep crimson side shafts, textured dark plaster wall, authentic anamorphic contrast, ${ANTI_AI_GUARDRAILS}`,
    rimLightColor: "#EF4444",
    cssGradient:
      "radial-gradient(circle at 76% 32%, rgba(220,38,38,0.52), transparent 58%), linear-gradient(135deg, #0a0707 0%, #170b0b 55%, #050404 100%)",
    sampleBgUrl: MOODY_DRAMATIC_BG,
    defaults: {
      bgBlur: 3,
      bgDesaturate: 0.16,
      rimLightIntensity: 0.88,
      rimLightAngle: 315,
      textColor: "#FFFFFF",
      grainOpacity: 0.048,
    },
  },
] as const;

export const DEFAULT_PRESET: CameraPreset = CAMERA_PRESETS[3];

export function buildPresetPrompt(
  preset: CameraPreset,
  userPrompt: string,
): string {
  const cleaned = userPrompt.trim() || "cinematic empty studio backdrop";
  return preset.promptTemplate.replace("{user_prompt}", cleaned);
}
