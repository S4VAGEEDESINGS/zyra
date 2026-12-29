import type { CardStyle, SidebarStyle } from "../types";

export interface ThemeOption {
  id: string;
  name: string;
  accent: string;
  glow2: string;
}

export type PatternId =
  | "aurora"
  | "mesh"
  | "grid"
  | "dots"
  | "scanlines"
  | "stripes"
  | "waves"
  | "rings";

export interface BackgroundOption {
  id: string;
  name: string;
  bg: [number, number, number];
  surface: [number, number, number];
  elevated: [number, number, number];
  hover: [number, number, number];
  line: [number, number, number];
  pattern: PatternId;
}

export interface FontOption {
  id: string;
  name: string;
  body: string;
  heading: string;
}

export interface CardStyleOption {
  id: CardStyle;
  name: string;
  descEn: string;
  descEs: string;
}

export interface SidebarStyleOption {
  id: SidebarStyle;
  name: string;
  descEn: string;
  descEs: string;
}

export interface ThemePack {
  id: string;
  name: string;
  descEn: string;
  descEs: string;
  accent: string;
  glow2: string;
  bgId: string;
  cardStyle: CardStyle;
  fontId: string;
  sidebarStyle: SidebarStyle;
  mode: "dark" | "light";
}

/* --------------------------------- Accents -------------------------------- */

export const THEMES: ThemeOption[] = [
  { id: "crimson", name: "Crimson", accent: "#ef4444", glow2: "#8b5cf6" },
  { id: "rose", name: "Rose", accent: "#f43f5e", glow2: "#a855f7" },
  { id: "orange", name: "Orange", accent: "#f97316", glow2: "#f43f5e" },
  { id: "amber", name: "Amber", accent: "#f59e0b", glow2: "#f43f5e" },
  { id: "emerald", name: "Emerald", accent: "#10b981", glow2: "#0ea5e9" },
  { id: "teal", name: "Teal", accent: "#14b8a6", glow2: "#3b82f6" },
  { id: "ocean", name: "Ocean", accent: "#0ea5e9", glow2: "#6366f1" },
  { id: "cobalt", name: "Cobalt", accent: "#3b82f6", glow2: "#8b5cf6" },
  { id: "indigo", name: "Indigo", accent: "#6366f1", glow2: "#0ea5e9" },
  { id: "violet", name: "Violet", accent: "#8b5cf6", glow2: "#ec4899" },
  { id: "fuchsia", name: "Fuchsia", accent: "#d946ef", glow2: "#6366f1" },
  { id: "slate", name: "Slate", accent: "#94a3b8", glow2: "#64748b" },
];

/* ------------------------------- Backgrounds ------------------------------ */

export const BACKGROUNDS: BackgroundOption[] = [
  {
    id: "midnight",
    name: "Midnight",
    bg: [9, 9, 14],
    surface: [20, 20, 29],
    elevated: [28, 28, 40],
    hover: [38, 38, 52],
    line: [52, 52, 70],
    pattern: "aurora",
  },
  {
    id: "abyss",
    name: "Abyss",
    bg: [7, 11, 20],
    surface: [15, 22, 36],
    elevated: [22, 31, 49],
    hover: [31, 42, 63],
    line: [46, 60, 86],
    pattern: "mesh",
  },
  {
    id: "forest",
    name: "Forest",
    bg: [7, 13, 11],
    surface: [14, 23, 19],
    elevated: [20, 32, 26],
    hover: [28, 42, 35],
    line: [42, 60, 51],
    pattern: "aurora",
  },
  {
    id: "plum",
    name: "Plum",
    bg: [13, 9, 20],
    surface: [24, 17, 34],
    elevated: [33, 24, 46],
    hover: [43, 32, 58],
    line: [62, 47, 80],
    pattern: "mesh",
  },
  {
    id: "graphite",
    name: "Graphite",
    bg: [10, 10, 11],
    surface: [19, 19, 22],
    elevated: [27, 27, 31],
    hover: [36, 36, 41],
    line: [52, 52, 60],
    pattern: "grid",
  },
  {
    id: "dusk",
    name: "Dusk",
    bg: [11, 9, 25],
    surface: [22, 18, 42],
    elevated: [31, 25, 56],
    hover: [42, 34, 72],
    line: [62, 52, 96],
    pattern: "aurora",
  },
  {
    id: "ember",
    name: "Ember",
    bg: [15, 9, 8],
    surface: [27, 17, 14],
    elevated: [37, 24, 20],
    hover: [50, 33, 27],
    line: [72, 48, 40],
    pattern: "aurora",
  },
  {
    id: "ice",
    name: "Ice",
    bg: [8, 13, 17],
    surface: [16, 26, 34],
    elevated: [23, 37, 48],
    hover: [31, 49, 63],
    line: [48, 72, 92],
    pattern: "mesh",
  },
  {
    id: "nord",
    name: "Nord",
    bg: [30, 33, 42],
    surface: [43, 49, 62],
    elevated: [52, 59, 74],
    hover: [62, 70, 87],
    line: [76, 86, 104],
    pattern: "grid",
  },
  {
    id: "dracula",
    name: "Dracula",
    bg: [28, 29, 40],
    surface: [40, 42, 58],
    elevated: [49, 51, 70],
    hover: [60, 62, 84],
    line: [74, 76, 100],
    pattern: "mesh",
  },
  {
    id: "tokyo",
    name: "Tokyo Night",
    bg: [15, 16, 27],
    surface: [27, 31, 49],
    elevated: [36, 41, 63],
    hover: [46, 52, 78],
    line: [62, 70, 100],
    pattern: "scanlines",
  },
  {
    id: "rosepine",
    name: "Rosé Pine",
    bg: [22, 20, 34],
    surface: [32, 30, 46],
    elevated: [41, 38, 58],
    hover: [52, 48, 72],
    line: [68, 62, 92],
    pattern: "dots",
  },
  {
    id: "solarized",
    name: "Solarized",
    bg: [0, 26, 34],
    surface: [7, 46, 55],
    elevated: [12, 58, 68],
    hover: [18, 72, 84],
    line: [32, 90, 102],
    pattern: "stripes",
  },
  {
    id: "monokai",
    name: "Monokai",
    bg: [24, 24, 20],
    surface: [38, 38, 32],
    elevated: [48, 47, 40],
    hover: [60, 59, 50],
    line: [76, 75, 64],
    pattern: "dots",
  },
  {
    id: "gruvbox",
    name: "Gruvbox",
    bg: [26, 27, 28],
    surface: [48, 44, 40],
    elevated: [58, 54, 49],
    hover: [70, 65, 58],
    line: [88, 81, 72],
    pattern: "stripes",
  },
  {
    id: "catppuccin",
    name: "Catppuccin",
    bg: [17, 17, 27],
    surface: [40, 41, 60],
    elevated: [50, 52, 74],
    hover: [61, 64, 89],
    line: [78, 82, 110],
    pattern: "mesh",
  },
  {
    id: "neon",
    name: "Neon",
    bg: [8, 10, 12],
    surface: [16, 20, 22],
    elevated: [22, 28, 30],
    hover: [29, 37, 40],
    line: [42, 54, 58],
    pattern: "rings",
  },
  {
    id: "cherry",
    name: "Cherry Blossom",
    bg: [24, 15, 21],
    surface: [40, 25, 34],
    elevated: [50, 32, 43],
    hover: [63, 41, 54],
    line: [82, 56, 72],
    pattern: "waves",
  },
];

/* ---------------------------------- Fonts --------------------------------- */

export const FONTS: FontOption[] = [
  {
    id: "system",
    name: "Segoe UI",
    body: '"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif',
    heading: '"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif',
  },
  {
    id: "modern",
    name: "Bahnschrift",
    body: '"Bahnschrift", "Segoe UI", system-ui, sans-serif',
    heading: '"Bahnschrift", "Segoe UI", system-ui, sans-serif',
  },
  {
    id: "rounded",
    name: "Rounded",
    body: '"Trebuchet MS", "Segoe UI", sans-serif',
    heading: '"Trebuchet MS", "Segoe UI", sans-serif',
  },
  {
    id: "humanist",
    name: "Candara",
    body: 'Candara, "Segoe UI", sans-serif',
    heading: 'Candara, "Segoe UI", sans-serif',
  },
  {
    id: "clean",
    name: "Calibri",
    body: 'Calibri, "Segoe UI", sans-serif',
    heading: '"Calibri Light", Calibri, sans-serif',
  },
  {
    id: "condensed",
    name: "Franklin Gothic",
    body: '"Franklin Gothic Medium", "Segoe UI", sans-serif',
    heading: '"Franklin Gothic Medium", "Segoe UI", sans-serif',
  },
  {
    id: "classic",
    name: "Palatino",
    body: '"Palatino Linotype", "Book Antiqua", Georgia, serif',
    heading: '"Palatino Linotype", Georgia, serif',
  },
  {
    id: "serif",
    name: "Georgia",
    body: 'Georgia, "Times New Roman", serif',
    heading: "Georgia, serif",
  },
  {
    id: "elegant",
    name: "Cambria",
    body: "Cambria, Georgia, serif",
    heading: "Cambria, Georgia, serif",
  },
  {
    id: "mono",
    name: "Cascadia Mono",
    body: '"Cascadia Code", Consolas, "Courier New", monospace',
    heading: '"Cascadia Code", Consolas, monospace',
  },
];

/* ------------------------------ Card / sidebar ----------------------------- */

export const CARD_STYLES: CardStyleOption[] = [
  {
    id: "default",
    name: "Classic",
    descEn: "Balanced dark panels with a soft border",
    descEs: "Paneles oscuros equilibrados con borde suave",
  },
  {
    id: "glass",
    name: "Glass",
    descEn: "Frosted translucent glass like macOS",
    descEs: "Cristal translúcido tipo macOS",
  },
  {
    id: "neumorphic",
    name: "Neumorphic",
    descEn: "Soft extruded cards with inner shadows",
    descEs: "Tarjetas con relieve y sombras internas",
  },
  {
    id: "flat",
    name: "Flat",
    descEn: "Minimal solid surfaces, sharp and clean",
    descEs: "Superficies sólidas minimalistas y limpias",
  },
  {
    id: "frosted",
    name: "Frosted",
    descEn: "Dense blur with a vivid top highlight",
    descEs: "Desenfoque denso con brillo superior",
  },
  {
    id: "soft-glow",
    name: "Soft Glow",
    descEn: "Colored glow around every card",
    descEs: "Resplandor de color alrededor de cada tarjeta",
  },
];

export const SIDEBAR_STYLES: SidebarStyleOption[] = [
  {
    id: "glass",
    name: "Glass",
    descEn: "Floating translucent sidebar",
    descEs: "Barra lateral flotante translúcida",
  },
  {
    id: "solid",
    name: "Solid",
    descEn: "Dense, opaque sidebar",
    descEs: "Barra lateral opaca y sólida",
  },
  {
    id: "vivid",
    name: "Vivid",
    descEn: "Accent-tinted gradient sidebar",
    descEs: "Barra lateral con degradado del acento",
  },
  {
    id: "minimal",
    name: "Minimal",
    descEn: "Barely-there glass with no shadow",
    descEs: "Cristal muy ligero y sin sombra",
  },
];

/* ------------------------------- Theme packs ------------------------------- */

export const THEME_PACKS: ThemePack[] = [
  {
    id: "midnight-blue",
    name: "Midnight Blue",
    descEn: "Deep blue night with crisp glass",
    descEs: "Noche azul profunda con cristal nítido",
    accent: "#3b82f6",
    glow2: "#8b5cf6",
    bgId: "midnight",
    cardStyle: "glass",
    fontId: "system",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "crimson-neon",
    name: "Crimson Neon",
    descEn: "Signature ZYRA red with violet aura",
    descEs: "Rojo ZYRA con aura violeta",
    accent: "#ef4444",
    glow2: "#8b5cf6",
    bgId: "midnight",
    cardStyle: "soft-glow",
    fontId: "modern",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    descEn: "Electric blue and purple on midnight",
    descEs: "Azul y púrpura eléctricos sobre medianoche",
    accent: "#7aa2f7",
    glow2: "#bb9af7",
    bgId: "tokyo",
    cardStyle: "glass",
    fontId: "clean",
    sidebarStyle: "minimal",
    mode: "dark",
  },
  {
    id: "dracula",
    name: "Dracula",
    descEn: "Purple glass with pink highlights",
    descEs: "Cristal morado con toques rosa",
    accent: "#bd93f9",
    glow2: "#ff79c6",
    bgId: "dracula",
    cardStyle: "glass",
    fontId: "rounded",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "nord",
    name: "Nord",
    descEn: "Arctic calm, flat and clean",
    descEs: "Calma ártica, plana y limpia",
    accent: "#88c0d0",
    glow2: "#81a1c1",
    bgId: "nord",
    cardStyle: "flat",
    fontId: "system",
    sidebarStyle: "solid",
    mode: "dark",
  },
  {
    id: "rose-pine",
    name: "Rosé Pine",
    descEn: "Romantic pink glow with serif headings",
    descEs: "Brillo rosa romántico con tipografía serif",
    accent: "#eb6f92",
    glow2: "#c4a7e7",
    bgId: "rosepine",
    cardStyle: "soft-glow",
    fontId: "serif",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "solarized",
    name: "Solarized",
    descEn: "Teal technical look with mono font",
    descEs: "Aspecto técnico verde azulado con fuente mono",
    accent: "#268bd2",
    glow2: "#2aa198",
    bgId: "solarized",
    cardStyle: "flat",
    fontId: "mono",
    sidebarStyle: "minimal",
    mode: "dark",
  },
  {
    id: "emerald-forest",
    name: "Emerald Forest",
    descEn: "Organic green glass",
    descEs: "Cristal verde orgánico",
    accent: "#10b981",
    glow2: "#0ea5e9",
    bgId: "forest",
    cardStyle: "glass",
    fontId: "humanist",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "ember",
    name: "Ember",
    descEn: "Warm orange fire on charred black",
    descEs: "Fuego naranja sobre negro carbonizado",
    accent: "#f97316",
    glow2: "#ef4444",
    bgId: "ember",
    cardStyle: "default",
    fontId: "condensed",
    sidebarStyle: "solid",
    mode: "dark",
  },
  {
    id: "catppuccin",
    name: "Catppuccin",
    descEn: "Soft pastel frosted glass",
    descEs: "Cristal esmerilado pastel suave",
    accent: "#cba6f7",
    glow2: "#f5c2e7",
    bgId: "catppuccin",
    cardStyle: "frosted",
    fontId: "rounded",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "aurora",
    name: "Aurora",
    descEn: "Violet-cyan aurora with vivid sidebar",
    descEs: "Aurora violeta-cyan con sidebar viva",
    accent: "#7c6aff",
    glow2: "#22d3ee",
    bgId: "dusk",
    cardStyle: "glass",
    fontId: "modern",
    sidebarStyle: "vivid",
    mode: "dark",
  },
  {
    id: "neon-cyber",
    name: "Neon Cyber",
    descEn: "Hacker green rings with mono type",
    descEs: "Anillos verdes hacker con fuente mono",
    accent: "#22c55e",
    glow2: "#06b6d4",
    bgId: "neon",
    cardStyle: "glass",
    fontId: "mono",
    sidebarStyle: "minimal",
    mode: "dark",
  },
  {
    id: "ocean-deep",
    name: "Ocean Deep",
    descEn: "Underwater blues and frosted cards",
    descEs: "Azules submarinos y tarjetas esmeriladas",
    accent: "#38bdf8",
    glow2: "#6366f1",
    bgId: "abyss",
    cardStyle: "frosted",
    fontId: "clean",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "cherry",
    name: "Cherry Blossom",
    descEn: "Sakura pinks with wave pattern",
    descEs: "Rosa sakura con patrón de ondas",
    accent: "#f472b6",
    glow2: "#a78bfa",
    bgId: "cherry",
    cardStyle: "soft-glow",
    fontId: "elegant",
    sidebarStyle: "glass",
    mode: "dark",
  },
  {
    id: "monochrome",
    name: "Monochrome",
    descEn: "Pure grayscale focus",
    descEs: "Enfoque en escala de grises puro",
    accent: "#e5e7eb",
    glow2: "#94a3b8",
    bgId: "graphite",
    cardStyle: "flat",
    fontId: "system",
    sidebarStyle: "minimal",
    mode: "dark",
  },
  {
    id: "daylight",
    name: "Daylight",
    descEn: "Bright light mode with glass cards",
    descEs: "Modo claro luminoso con tarjetas de cristal",
    accent: "#2563eb",
    glow2: "#7c3aed",
    bgId: "midnight",
    cardStyle: "glass",
    fontId: "system",
    sidebarStyle: "glass",
    mode: "light",
  },
];

/* --------------------------------- Helpers -------------------------------- */

export function hexToRgb(
  hex: string,
  fallback: [number, number, number] = [239, 68, 68],
): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return fallback;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function hexToRgbString(hex: string): string {
  return hexToRgb(hex).join(",");
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

/** Complementary glow for custom accent colors. */
export function deriveSecondaryGlow(accent: [number, number, number]): [number, number, number] {
  const [h, s, l] = rgbToHsl(accent);
  const warm = h < 55 || h > 330;
  const nextHue = (h + (warm ? -38 : 32) + 360) % 360;
  const nextSat = Math.min(0.85, Math.max(0.55, s));
  const nextLight = Math.min(0.62, Math.max(0.44, l * 0.95 + 0.05));
  return hslToRgb(nextHue, nextSat, nextLight);
}

/** Relative luminance based contrast: dark text for bright accents (amber, emerald...). */
function accentForeground(accent: [number, number, number]): [number, number, number] {
  const lin = (v: number) => {
    const n = v / 255;
    return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin(accent[0]) + 0.7152 * lin(accent[1]) + 0.0722 * lin(accent[2]);
  return lum > 0.36 ? [12, 12, 18] : [255, 255, 255];
}

export function contrastText(hex: string): string {
  const fg = accentForeground(hexToRgb(hex));
  return fg[0] > 200 ? "#ffffff" : "#0c0c12";
}

function setVar(name: string, rgb: [number, number, number]) {
  document.documentElement.style.setProperty(name, rgb.join(" "));
}

const LIGHT_PALETTE = {
  bg: [238, 241, 247] as [number, number, number],
  surface: [250, 251, 254] as [number, number, number],
  elevated: [255, 255, 255] as [number, number, number],
  hover: [228, 233, 243] as [number, number, number],
  line: [201, 208, 222] as [number, number, number],
  text: [18, 21, 32] as [number, number, number],
  muted: [88, 96, 114] as [number, number, number],
};

const DARK_TEXT: [number, number, number] = [245, 245, 247];
const DARK_MUTED: [number, number, number] = [158, 164, 180];

export interface AppearanceOptions {
  accentColor: string;
  backgroundId: string;
  fontSize: number;
  themeId?: string;
  wallpaperImage?: string;
  glassBlur?: number;
  mode?: "dark" | "light";
  cardStyle?: CardStyle;
  cardRadius?: number;
  fontId?: string;
  sidebarStyle?: SidebarStyle;
  density?: string;
  uiScale?: number;
  reduceMotion?: boolean;
  highContrast?: boolean;
  customTheme?: { bg: string; surface: string; accent: string; text: string };
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function applyAppearance(opts: AppearanceOptions) {
  const theme = THEMES.find((t) => t.id === opts.themeId);
  let accent: [number, number, number] =
    opts.accentColor && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(opts.accentColor)
      ? hexToRgb(opts.accentColor)
      : theme
        ? hexToRgb(theme.accent)
        : [239, 68, 68];
  let glow2: [number, number, number] = theme
    ? hexToRgb(theme.glow2)
    : deriveSecondaryGlow(accent);
  const bg = BACKGROUNDS.find((b) => b.id === opts.backgroundId) ?? BACKGROUNDS[0];
  const root = document.documentElement;
  let light = opts.mode === "light";
  let palette: {
    bg: [number, number, number];
    surface: [number, number, number];
    elevated: [number, number, number];
    hover: [number, number, number];
    line: [number, number, number];
    text: [number, number, number];
    muted: [number, number, number];
  };

  if (opts.customTheme) {
    const t = opts.customTheme;
    const cbg = hexToRgb(t.bg, [10, 10, 15]);
    const csf = hexToRgb(t.surface, [20, 20, 29]);
    const ctext = hexToRgb(t.text, [245, 245, 247]);
    accent = hexToRgb(t.accent);
    glow2 = deriveSecondaryGlow(accent);
    light = false;
    palette = {
      bg: cbg,
      surface: csf,
      elevated: mixRgb(csf, ctext, 0.07),
      hover: mixRgb(csf, ctext, 0.13),
      line: mixRgb(csf, ctext, 0.25),
      text: ctext,
      muted: mixRgb(ctext, csf, 0.34),
    };
  } else if (light) {
    palette = LIGHT_PALETTE;
  } else {
    palette = {
      bg: bg.bg,
      surface: bg.surface,
      elevated: bg.elevated,
      hover: bg.hover,
      line: bg.line,
      text: DARK_TEXT,
      muted: DARK_MUTED,
    };
  }

  root.dataset.mode = light ? "light" : "dark";
  root.dataset.cardStyle = opts.cardStyle ?? "default";
  root.dataset.sidebarStyle = opts.sidebarStyle ?? "glass";
  root.dataset.density = opts.density ?? "comfortable";
  root.dataset.reduceMotion = opts.reduceMotion ? "true" : "false";
  root.dataset.highContrast = opts.highContrast ? "true" : "false";
  root.dataset.bgPattern = light ? "aurora" : opts.customTheme ? "aurora" : bg.pattern;

  setVar("--c-accent", accent);
  setVar("--c-accent-fg", accentForeground(accent));
  setVar("--c-bg", palette.bg);
  setVar("--c-surface", palette.surface);
  setVar("--c-elevated", palette.elevated);
  setVar("--c-hover", palette.hover);
  setVar("--c-line", palette.line);
  setVar("--c-text", palette.text);
  setVar("--c-muted", palette.muted);
  setVar("--bg-glow", accent);
  setVar("--bg-glow-2", glow2);

  const font = FONTS.find((f) => f.id === opts.fontId) ?? FONTS[0];
  root.style.setProperty("--font-body", font.body);
  root.style.setProperty("--font-heading", font.heading);
  root.style.setProperty(
    "--card-radius",
    `${Math.min(28, Math.max(6, opts.cardRadius ?? 18))}px`,
  );

  const blur = Math.min(60, Math.max(0, opts.glassBlur ?? 26));
  root.style.setProperty("--glass-blur", `${blur}px`);
  root.style.setProperty(
    "--wallpaper-image",
    opts.wallpaperImage ? `url("${opts.wallpaperImage}")` : "none",
  );
  root.style.fontSize = `${Math.min(18, Math.max(12, opts.fontSize || 14))}px`;
  const scale = Math.min(130, Math.max(80, opts.uiScale ?? 100));
  root.style.zoom = scale === 100 ? "" : `${scale}%`;
}