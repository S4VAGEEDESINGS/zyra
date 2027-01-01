import { create } from "zustand";
import type { Language, Settings, WidgetConfig } from "../types";
import { repo } from "../lib/repo";
import { applyAppearance } from "../lib/themes";
import { nowISO, setDatePrefs } from "../lib/date";
import { defaultShortcuts } from "../lib/shortcuts";

const SETTINGS_COLLECTION = "settings";
const SETTINGS_ID = "main";

function detectLanguage(): Language {
  try {
    const nav = typeof navigator !== "undefined" ? navigator.language.slice(0, 2) : "en";
    if (["en", "es", "fr", "de", "pt"].includes(nav)) return nav as Language;
  } catch {
    /* ignore */
  }
  return "en";
}

export const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: "greeting", type: "greeting", visible: true, size: "large" },
  { id: "focus", type: "focus", visible: true, size: "medium" },
  { id: "calendar", type: "calendar", visible: true, size: "medium" },
  { id: "tasks", type: "tasks", visible: true, size: "large" },
  { id: "stats", type: "stats", visible: true, size: "large" },
  { id: "capture", type: "capture", visible: true, size: "large" },
  { id: "goals", type: "goals", visible: true, size: "medium" },
  { id: "weather", type: "weather", visible: true, size: "medium" },
  { id: "notes", type: "notes", visible: true, size: "large" },
  { id: "achievements", type: "achievements", visible: true, size: "large" },
];

export function defaultSettings(): Settings {
  const now = nowISO();
  return {
    language: detectLanguage(),
    username: "Player",
    notifications: true,
    soundsEnabled: true,
    themeId: "crimson",
    accentColor: "#ef4444",
    backgroundId: "midnight",
    fontSize: 14,
    density: "comfortable",
    sidebarCollapsed: false,
    widgets: DEFAULT_WIDGETS.map((w) => ({ ...w })),
    dailyGoalMinutes: 120,
    workStartTime: "09:00",
    workEndTime: "17:00",
    weatherCity: "",
    focusWorkMinutes: 25,
    focusShortBreakMinutes: 5,
    focusLongBreakMinutes: 15,
    focusLongBreakEvery: 4,
    shortcuts: defaultShortcuts(),
    wallpaperImage: "",
    glassBlur: 26,
    mode: "dark",
    pinEnabled: false,
    pinSalt: "",
    pinHash: "",
    pinIterations: 0,
    cardStyle: "default",
    cardRadius: 18,
    fontId: "system",
    sidebarStyle: "glass",
    uiScale: 100,
    dateFormat: "yyyy-MM-dd",
    timeFormat: "HH:mm",
    reduceMotion: false,
    highContrast: false,
    focusAutoStart: false,
    closeToTray: true,
    customThemes: [],
    createdAt: now,
    updatedAt: now,
  };
}

function normalizeSettings(raw: Partial<Settings>): Settings {
  const base = defaultSettings();
  const merged: Settings = { ...base, ...raw };
  if (!Array.isArray(merged.widgets) || merged.widgets.length === 0) {
    merged.widgets = base.widgets;
  } else {
    // Add newly introduced widgets without touching the user's layout.
    const ids = new Set(merged.widgets.map((w) => w.id));
    const missing = base.widgets.filter((w) => !ids.has(w.id));
    if (missing.length > 0) merged.widgets = [...merged.widgets, ...missing];
  }
  merged.shortcuts = { ...base.shortcuts, ...(raw.shortcuts ?? {}) };
  if (!Array.isArray(raw.customThemes)) merged.customThemes = [];
  return merged;
}

function appearanceOf(s: Settings) {
  setDatePrefs({ dateFormat: s.dateFormat, timeFormat: s.timeFormat });
  try {
    document.documentElement.lang = s.language;
  } catch {
    /* ignore */
  }
  return {
    accentColor: s.accentColor,
    backgroundId: s.backgroundId,
    fontSize: s.fontSize,
    themeId: s.themeId,
    wallpaperImage: s.wallpaperImage,
    glassBlur: s.glassBlur,
    mode: s.mode,
    cardStyle: s.cardStyle,
    cardRadius: s.cardRadius,
    fontId: s.fontId,
    sidebarStyle: s.sidebarStyle,
    density: s.density,
    uiScale: s.uiScale,
    reduceMotion: s.reduceMotion,
    highContrast: s.highContrast,
    customTheme: (() => {
      const ct = s.customThemes.find((t) => t.id === s.themeId);
      return ct
        ? { bg: ct.bg, surface: ct.surface, accent: ct.accent, text: ct.text }
        : undefined;
    })(),
  };
}

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<Settings>) => Promise<void>;
  reset: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: defaultSettings(),
  loaded: false,

  async load() {
    const stored = await repo.getItem(SETTINGS_COLLECTION, SETTINGS_ID);
    let settings: Settings;
    if (stored) {
      settings = normalizeSettings(stored.data as Partial<Settings>);
    } else {
      settings = defaultSettings();
      await repo.put(SETTINGS_COLLECTION, SETTINGS_ID, settings);
    }
    applyAppearance(appearanceOf(settings));
    set({ settings, loaded: true });
  },

  async update(patch: Partial<Settings>) {
    const next: Settings = { ...get().settings, ...patch, updatedAt: nowISO() };
    applyAppearance(appearanceOf(next));
    set({ settings: next });
    await repo.put(SETTINGS_COLLECTION, SETTINGS_ID, next);
  },

  async reset() {
    const next = defaultSettings();
    applyAppearance(appearanceOf(next));
    set({ settings: next });
    await repo.put(SETTINGS_COLLECTION, SETTINGS_ID, next);
  },
}));
