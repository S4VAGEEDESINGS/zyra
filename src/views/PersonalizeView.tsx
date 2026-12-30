import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  Sparkles,
  Check,
  Plus,
  Pencil,
  Trash2,
  Download,
  Upload,
  RotateCcw,
  Moon,
  Sun,
  Palette,
  Image as ImageIcon,
  LayoutGrid,
  Type as TypeIcon,
  PanelLeft,
  Wand2,
  Clock,
  X,
} from "lucide-react";
import type { CardStyle, CustomTheme } from "../types";
import { useT, type TKey } from "../lib/i18n";
import {
  BACKGROUNDS,
  CARD_STYLES,
  FONTS,
  SIDEBAR_STYLES,
  THEME_PACKS,
  THEMES,
  contrastText,
  hexToRgbString,
} from "../lib/themes";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { Button, ConfirmDialog, IconButton, Toggle } from "../components/ui";

type Tab = "themes" | "backgrounds" | "cards" | "fonts" | "sidebar" | "custom";

const TABS: { id: Tab; icon: typeof Sparkles; label: TKey }[] = [
  { id: "themes", icon: Sparkles, label: "personalize.tabThemes" },
  { id: "backgrounds", icon: ImageIcon, label: "personalize.tabBackgrounds" },
  { id: "cards", icon: LayoutGrid, label: "personalize.tabCards" },
  { id: "fonts", icon: TypeIcon, label: "personalize.tabFonts" },
  { id: "sidebar", icon: PanelLeft, label: "personalize.tabSidebar" },
  { id: "custom", icon: Wand2, label: "personalize.tabCustom" },
];

const QUICK_PALETTES: { nameKey: TKey; bg: string; surface: string; accent: string; text: string }[] = [
  { nameKey: "personalize.paletteCrimson", bg: "#0a0608", surface: "#1a0f14", accent: "#ef4444", text: "#fef2f2" },
  { nameKey: "personalize.paletteMidnight", bg: "#0a0a2e", surface: "#161640", accent: "#7c6aff", text: "#e8e6ff" },
  { nameKey: "personalize.paletteForest", bg: "#07130c", surface: "#0f2418", accent: "#34d399", text: "#ecfdf5" },
  { nameKey: "personalize.paletteOcean", bg: "#071320", surface: "#0f2035", accent: "#38bdf8", text: "#f0f9ff" },
  { nameKey: "personalize.paletteSunset", bg: "#1a0f0a", surface: "#2a1a12", accent: "#fb923c", text: "#fff7ed" },
  { nameKey: "personalize.paletteLight", bg: "#eef1f7", surface: "#ffffff", accent: "#2563eb", text: "#12151f" },
];

interface DraftTheme {
  id: string | null;
  name: string;
  bg: string;
  surface: string;
  accent: string;
  text: string;
  cardStyle: CardStyle;
}

function emptyDraft(): DraftTheme {
  return {
    id: null,
    name: "",
    bg: "#0a0a12",
    surface: "#151521",
    accent: "#ef4444",
    text: "#f4f4f5",
    cardStyle: "glass",
  };
}

export function PersonalizeView() {
  const t = useT();
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const toast = useUiStore((s) => s.toast);
  const [tab, setTab] = useState<Tab>("themes");
  const [draft, setDraft] = useState<DraftTheme>(emptyDraft);
  const [deletingTheme, setDeletingTheme] = useState<CustomTheme | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  const activePack = THEME_PACKS.find((p) => p.id === settings.themeId);
  const activeCustom = settings.customThemes.find((c) => c.id === settings.themeId);
  const activeThemeName =
    activeCustom?.name ??
    activePack?.name ??
    THEMES.find(
      (th) => th.accent.toLowerCase() === settings.accentColor.toLowerCase(),
    )?.name ??
    settings.accentColor.toUpperCase();

  const onWallpaperPicked = (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      toast(t("settings.wallpaperTooBig"), "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void update({ wallpaperImage: reader.result });
        toast(t("toast.saved"), "success");
      }
    };
    reader.readAsDataURL(file);
  };

  const applyPack = (pack: (typeof THEME_PACKS)[number]) => {
    void update({
      themeId: pack.id,
      accentColor: pack.accent,
      backgroundId: pack.bgId,
      cardStyle: pack.cardStyle,
      fontId: pack.fontId,
      sidebarStyle: pack.sidebarStyle,
      mode: pack.mode,
    });
  };

  const applyCustom = (theme: CustomTheme) => {
    void update({
      themeId: theme.id,
      accentColor: theme.accent,
      cardStyle: theme.cardStyle,
      mode: "dark",
    });
  };

  const saveDraft = async () => {
    const name = draft.name.trim() || t("personalize.customThemeNamePlaceholder");
    const existing = draft.id
      ? settings.customThemes.find((x) => x.id === draft.id)
      : undefined;
    const item: CustomTheme = {
      id: existing?.id ?? newId("theme"),
      name,
      bg: draft.bg,
      surface: draft.surface,
      accent: draft.accent,
      text: draft.text,
      cardStyle: draft.cardStyle,
      createdAt: existing?.createdAt ?? nowISO(),
    };
    const customThemes = existing
      ? settings.customThemes.map((x) => (x.id === item.id ? item : x))
      : [...settings.customThemes, item];
    await update({
      customThemes,
      themeId: item.id,
      accentColor: item.accent,
      cardStyle: item.cardStyle,
      mode: "dark",
    });
    toast(t("personalize.themeSaved"), "success");
    setDraft(emptyDraft());
    setTab("custom");
  };

  const exportTheme = (theme: CustomTheme) => {
    const blob = new Blob([JSON.stringify(theme, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zyra-theme-${theme.name.replace(/\s+/g, "-").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t("personalize.themeExported"), "success");
  };

  const importTheme = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<CustomTheme>;
      const hex = /^#[0-9a-fA-F]{6}$/;
      if (
        !parsed ||
        typeof parsed.name !== "string" ||
        !hex.test(String(parsed.bg)) ||
        !hex.test(String(parsed.surface)) ||
        !hex.test(String(parsed.accent)) ||
        !hex.test(String(parsed.text))
      ) {
        throw new Error("invalid");
      }
      const item: CustomTheme = {
        id: newId("theme"),
        name: parsed.name,
        bg: parsed.bg as string,
        surface: parsed.surface as string,
        accent: parsed.accent as string,
        text: parsed.text as string,
        cardStyle: (CARD_STYLES.some((c) => c.id === parsed.cardStyle)
          ? parsed.cardStyle
          : "glass") as CardStyle,
        createdAt: nowISO(),
      };
      await update({ customThemes: [...settings.customThemes, item] });
      toast(t("personalize.themeImported"), "success");
    } catch {
      toast(t("personalize.invalidTheme"), "error");
    }
  };

  const removeTheme = async (theme: CustomTheme) => {
    const customThemes = settings.customThemes.filter((x) => x.id !== theme.id);
    if (settings.themeId === theme.id) {
      const fallback = THEME_PACKS[0];
      await update({
        customThemes,
        themeId: fallback.id,
        accentColor: fallback.accent,
        backgroundId: fallback.bgId,
        cardStyle: fallback.cardStyle,
        fontId: fallback.fontId,
        sidebarStyle: fallback.sidebarStyle,
        mode: fallback.mode,
      });
    } else {
      await update({ customThemes });
    }
    toast(t("personalize.themeDeleted"), "info");
  };

  const resetAppearance = () => {
    void update({
      themeId: "crimson-neon",
      accentColor: "#ef4444",
      backgroundId: "midnight",
      cardStyle: "soft-glow",
      cardRadius: 18,
      fontId: "system",
      sidebarStyle: "glass",
      uiScale: 100,
      density: "comfortable",
      reduceMotion: false,
      highContrast: false,
      glassBlur: 26,
      mode: "dark",
      wallpaperImage: "",
    });
    toast(t("settings.resetDone"), "success");
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border border-accent/25 bg-gradient-to-br from-accent/25 via-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_20px_44px_-20px_rgb(var(--c-accent)/0.85)] sm:flex">
            <Palette size={28} />
          </div>
          <div className="min-w-0">
            <h1 className="text-gradient text-4xl font-semibold leading-none tracking-tight sm:text-[42px]">
              {t("personalize.title")}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                <Sparkles size={11} />
                {activeThemeName}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-muted">
                {settings.mode === "light" ? (
                  <Sun size={11} className="text-amber-400" />
                ) : (
                  <Moon size={11} className="text-sky-400" />
                )}
                {t(settings.mode === "light" ? "personalize.modeLight" : "personalize.modeDark")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-muted">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/25"
                  style={{ backgroundColor: settings.accentColor }}
                />
                {settings.accentColor.toUpperCase()}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">{t("personalize.subtitle")}</p>
          </div>
        </div>
        <Button variant="outline" icon={<RotateCcw size={14} />} onClick={resetAppearance}>
          {t("common.reset")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-1 rounded-[16px] border border-white/[0.08] bg-white/[0.03] p-1.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-[11px] px-3.5 py-2.5 text-[12.5px] font-medium transition ${
                    active
                      ? "bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)]"
                      : "text-muted hover:bg-white/[0.06] hover:text-content"
                  }`}
                >
                  <Icon size={14} />
                  {t(item.label)}
                  {item.id === "custom" && settings.customThemes.length > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                        active ? "bg-black/15" : "bg-white/[0.08] text-muted"
                      }`}
                    >
                      {settings.customThemes.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {tab === "themes" && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {THEME_PACKS.map((pack) => {
                const bg = BACKGROUNDS.find((b) => b.id === pack.bgId) ?? BACKGROUNDS[0];
                const active =
                  settings.themeId === pack.id &&
                  settings.backgroundId === pack.bgId &&
                  settings.accentColor.toLowerCase() === pack.accent.toLowerCase();
                const isLight = pack.mode === "light";
                const textColor = isLight ? "#12151f" : "#f4f4f5";
                const packBg = isLight ? "#eef1f7" : `rgb(${bg.bg.join(",")})`;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => applyPack(pack)}
                    className={`group relative overflow-hidden rounded-[18px] border p-3 text-left transition-all duration-200 hover:-translate-y-1 ${
                      active
                        ? "border-accent/70 bg-white/[0.025] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.3),0_20px_40px_-22px_rgb(var(--c-accent)/0.65)]"
                        : "border-white/[0.09] bg-white/[0.015] hover:border-white/[0.22] hover:shadow-[0_18px_34px_-24px_rgb(0_0_0/0.85)]"
                    }`}
                  >
                    <div
                      className="relative mb-3 flex h-[108px] gap-2 overflow-hidden rounded-[12px] border p-2"
                      style={{
                        backgroundColor: packBg,
                        borderColor: isLight ? "rgba(15,23,42,0.1)" : "rgba(255,255,255,0.1)",
                      }}
                    >
                      <div
                        className="flex w-[30%] flex-col gap-1.5 rounded-[8px] p-1.5"
                        style={{
                          backgroundColor: isLight ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.06)",
                        }}
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className="h-2.5 w-2.5 rounded-[3px]"
                            style={{ backgroundColor: pack.accent }}
                          />
                          <span
                            className="h-1.5 flex-1 rounded-full"
                            style={{ backgroundColor: textColor, opacity: 0.35 }}
                          />
                        </div>
                        {[0, 1, 2, 3].map((i) => (
                          <div
                            key={i}
                            className="h-1.5 rounded-full"
                            style={{
                              backgroundColor: i === 1 ? pack.accent : textColor,
                              opacity: i === 1 ? 0.9 : 0.14,
                              width: i === 1 ? "88%" : "68%",
                            }}
                          />
                        ))}
                        <div className="mt-auto flex items-center gap-1">
                          <span
                            className="h-4 w-4 rounded-full"
                            style={{ backgroundColor: pack.glow2 }}
                          />
                          <span
                            className="h-1.5 flex-1 rounded-full"
                            style={{ backgroundColor: textColor, opacity: 0.2 }}
                          />
                        </div>
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="h-2 w-1/2 rounded-full"
                            style={{ backgroundColor: textColor, opacity: 0.75 }}
                          />
                          <span
                            className="h-4 w-8 rounded-full"
                            style={{ backgroundColor: pack.accent }}
                          />
                        </div>
                        <div
                          className="flex-1 rounded-[8px] border p-2"
                          style={{
                            backgroundColor: isLight
                              ? "rgba(255,255,255,0.72)"
                              : "rgba(255,255,255,0.07)",
                            borderColor: isLight
                              ? "rgba(15,23,42,0.1)"
                              : "rgba(255,255,255,0.13)",
                          }}
                        >
                          <div
                            className="h-1.5 w-2/3 rounded-full"
                            style={{ backgroundColor: textColor, opacity: 0.6 }}
                          />
                          <div
                            className="mt-1.5 h-1 w-full rounded-full"
                            style={{ backgroundColor: textColor, opacity: 0.18 }}
                          />
                          <div
                            className="mt-1 h-1 w-4/5 rounded-full"
                            style={{ backgroundColor: textColor, opacity: 0.18 }}
                          />
                          <div className="mt-2 flex items-center gap-1">
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: pack.accent, opacity: 0.8 }}
                            />
                            <span
                              className="h-1 w-10 rounded-full"
                              style={{ backgroundColor: textColor, opacity: 0.25 }}
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <div
                            className="h-4 rounded-[6px]"
                            style={{ backgroundColor: pack.accent, opacity: 0.88 }}
                          />
                          <div
                            className="h-4 rounded-[6px]"
                            style={{ backgroundColor: textColor, opacity: 0.1 }}
                          />
                        </div>
                      </div>
                      {active && (
                        <span
                          className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full shadow-[0_4px_10px_-4px_rgb(0_0_0/0.7)]"
                          style={{ backgroundColor: pack.accent, color: contrastText(pack.accent) }}
                        >
                          <Check size={12} />
                        </span>
                      )}
                    </div>
                    <div className="flex items-start justify-between gap-2 px-0.5 pb-0.5">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold tracking-tight">
                          {pack.name}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">
                          {settings.language === "es" ? pack.descEs : pack.descEn}
                        </p>
                      </div>
                      {active && (
                        <span className="shrink-0 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent">
                          {t("personalize.inUse")}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "backgrounds" && (
            <div className="space-y-4">
              <div className="card relative overflow-hidden p-4">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/10 blur-3xl"
                />
                <div className="relative flex flex-wrap items-center gap-4">
                  <div
                    className="h-20 w-32 shrink-0 overflow-hidden rounded-[12px] border border-white/[0.1] bg-cover bg-center shadow-[0_12px_28px_-16px_rgb(0_0_0/0.8)]"
                    style={{
                      backgroundImage: settings.wallpaperImage
                        ? `url("${settings.wallpaperImage}")`
                        : "linear-gradient(135deg, rgb(var(--c-surface)), rgb(var(--c-elevated)))",
                    }}
                  >
                    {!settings.wallpaperImage && (
                      <div className="flex h-full w-full items-center justify-center text-muted/50">
                        <ImageIcon size={22} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <ImageIcon size={14} className="text-accent" />
                      {t("settings.wallpaper")}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {t("settings.wallpaperHint")}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <input
                        ref={wallpaperInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onWallpaperPicked(file);
                          e.target.value = "";
                        }}
                      />
                      <Button
                        variant="outline"
                        icon={<Upload size={13} />}
                        onClick={() => wallpaperInputRef.current?.click()}
                      >
                        {t("settings.wallpaper")}
                      </Button>
                      {settings.wallpaperImage && (
                        <Button
                          variant="ghost"
                          icon={<X size={13} />}
                          onClick={() => void update({ wallpaperImage: "" })}
                        >
                          {t("settings.wallpaperRemove")}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {BACKGROUNDS.map((bg) => {
                  const active =
                    settings.backgroundId === bg.id &&
                    !settings.customThemes.some((c) => c.id === settings.themeId);
                  const accentRgb = hexToRgbString(settings.accentColor);
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => void update({ backgroundId: bg.id })}
                      className={`group relative overflow-hidden rounded-[16px] border p-2 text-left transition-all duration-200 hover:-translate-y-1 ${
                        active
                          ? "border-accent/70 bg-accent/[0.04] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.3),0_16px_32px_-22px_rgb(var(--c-accent)/0.6)]"
                          : "border-white/[0.09] bg-white/[0.015] hover:border-white/[0.22]"
                      }`}
                    >
                      <span
                        className="relative mb-2 block h-24 w-full overflow-hidden rounded-[11px] border border-white/[0.08]"
                        style={{
                          background: `radial-gradient(120px 70px at 20% 10%, rgb(${accentRgb} / 0.45), transparent 70%), linear-gradient(135deg, rgb(${bg.bg.join(",")}), rgb(${bg.elevated.join(",")}))`,
                        }}
                      >
                        <span className="absolute left-2.5 top-2.5 h-1.5 w-9 rounded-full bg-white/25" />
                        <span className="absolute left-2.5 top-5 h-7 w-14 rounded-[7px] border border-white/10 bg-white/[0.08]" />
                        <span className="absolute bottom-2.5 right-2.5 h-6 w-9 rounded-[7px] border border-white/10 bg-white/[0.06]" />
                        {active && (
                          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent accent-fg shadow-[0_4px_10px_-4px_rgb(0_0_0/0.7)]">
                            <Check size={12} />
                          </span>
                        )}
                      </span>
                      <span className="flex items-center justify-between gap-1 px-1 pb-0.5 text-xs">
                        <span className="truncate font-medium">{bg.name}</span>
                        <span className="chip shrink-0 !px-1.5 !py-0 text-[9px] capitalize">
                          {bg.pattern}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "cards" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CARD_STYLES.map((style) => {
                const active = settings.cardStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => void update({ cardStyle: style.id })}
                    className={`relative overflow-hidden rounded-[16px] border p-3 text-left transition-all duration-200 hover:-translate-y-1 ${
                      active
                        ? "border-accent/70 bg-accent/[0.06] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.25)]"
                        : "border-white/[0.09] bg-white/[0.02] hover:border-white/[0.22]"
                    }`}
                  >
                    {active && (
                      <span className="absolute right-3 top-3 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-accent accent-fg shadow-[0_4px_10px_-4px_rgb(0_0_0/0.7)]">
                        <Check size={12} />
                      </span>
                    )}
                    <CardStylePreview cardStyle={style.id} />
                    <p className="mt-3 flex items-center gap-1.5 text-sm font-medium">
                      {style.name}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      {settings.language === "es" ? style.descEs : style.descEn}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "fonts" && (
            <div className="space-y-4">
              <div className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <TypeIcon size={14} className="text-accent" />
                      {t("settings.fontSize")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {t("personalize.fontSizeHint")}
                    </p>
                  </div>
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted">
                    {settings.fontSize}px
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={18}
                  value={settings.fontSize}
                  onChange={(e) => void update({ fontSize: Number(e.target.value) })}
                  className="mt-3 w-full accent-[rgb(var(--c-accent))]"
                />
                <p
                  className="mt-3 rounded-[12px] border border-white/[0.06] bg-white/[0.025] px-3.5 py-3 leading-relaxed text-content/90"
                  style={{ fontSize: `${settings.fontSize}px` }}
                >
                  {t("personalize.fontSizeSample")}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {FONTS.map((font) => {
                  const active = settings.fontId === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => void update({ fontId: font.id })}
                      className={`relative overflow-hidden rounded-[16px] border p-4 text-left transition-all duration-200 hover:-translate-y-1 ${
                        active
                          ? "border-accent/70 bg-accent/[0.06] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.25)]"
                          : "border-white/[0.09] bg-white/[0.02] hover:border-white/[0.22]"
                      }`}
                    >
                      {active && (
                        <span className="absolute right-3 top-3 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-accent accent-fg shadow-[0_4px_10px_-4px_rgb(0_0_0/0.7)]">
                          <Check size={12} />
                        </span>
                      )}
                      <div className="flex items-start justify-between gap-2 pr-7">
                        <span
                          className="text-3xl font-semibold leading-none tracking-tight"
                          style={{ fontFamily: font.heading }}
                        >
                          Aa
                        </span>
                        <span
                          className="mt-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-muted"
                          style={{ fontFamily: font.body }}
                        >
                          {font.name}
                        </span>
                      </div>
                      <p
                        className="mt-3 truncate text-xs text-muted"
                        style={{ fontFamily: font.body }}
                      >
                        The quick brown fox · 0123456789
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "sidebar" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SIDEBAR_STYLES.map((style) => {
                const active = settings.sidebarStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => void update({ sidebarStyle: style.id })}
                    className={`relative overflow-hidden rounded-[16px] border p-3 text-left transition-all duration-200 hover:-translate-y-1 ${
                      active
                        ? "border-accent/70 bg-accent/[0.06] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.25)]"
                        : "border-white/[0.09] bg-white/[0.02] hover:border-white/[0.22]"
                    }`}
                  >
                    {active && (
                      <span className="absolute right-3 top-3 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-accent accent-fg shadow-[0_4px_10px_-4px_rgb(0_0_0/0.7)]">
                        <Check size={12} />
                      </span>
                    )}
                    <SidebarStylePreview style={style.id} />
                    <p className="mt-3 flex items-center gap-1.5 text-sm font-medium">
                      {style.name}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                      {settings.language === "es" ? style.descEs : style.descEn}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "custom" && (
            <div className="space-y-4">
              <div className="card p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Wand2 size={15} className="text-accent" />
                    {draft.id ? t("personalize.edit") : t("personalize.newTheme")}
                  </p>
                  {draft.id && (
                    <Button variant="ghost" onClick={() => setDraft(emptyDraft())}>
                      {t("common.cancel")}
                    </Button>
                  )}
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="label">{t("personalize.customThemeName")}</label>
                    <input
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      placeholder={t("personalize.customThemeNamePlaceholder")}
                      className="input"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      [
                        ["bg", "personalize.customBg"],
                        ["surface", "personalize.customSurface"],
                        ["accent", "personalize.customAccent"],
                        ["text", "personalize.customText"],
                      ] as const
                    ).map(([key, labelKey]) => (
                      <div key={key}>
                        <label className="label">{t(labelKey)}</label>
                        <div className="flex items-center gap-2 rounded-[11px] border border-white/[0.1] bg-white/[0.05] px-2 py-1.5">
                          <input
                            type="color"
                            value={draft[key]}
                            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                            className="color-input !h-7 !w-7"
                          />
                          <span className="font-mono text-[10px] uppercase text-muted">
                            {draft[key]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div>
                    <label className="label">{t("personalize.quickPalettes")}</label>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_PALETTES.map((p) => (
                        <button
                          key={p.nameKey}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              bg: p.bg,
                              surface: p.surface,
                              accent: p.accent,
                              text: p.text,
                            })
                          }
                          className="flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11px] transition hover:border-white/[0.2] hover:bg-white/[0.08]"
                        >
                          <span
                            className="flex h-4 w-4 overflow-hidden rounded-full border border-white/20"
                            style={{
                              background: `linear-gradient(135deg, ${p.bg} 50%, ${p.accent} 50%)`,
                            }}
                          />
                          {t(p.nameKey)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label">{t("personalize.cardStyle")}</label>
                      <select
                        value={draft.cardStyle}
                        onChange={(e) =>
                          setDraft({ ...draft, cardStyle: e.target.value as CardStyle })
                        }
                        className="input"
                      >
                        {CARD_STYLES.map((cs) => (
                          <option key={cs.id} value={cs.id}>
                            {cs.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <Button
                        className="w-full"
                        icon={<Plus size={15} />}
                        onClick={() => void saveDraft()}
                      >
                        {draft.id ? t("personalize.updateTheme") : t("personalize.saveTheme")}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium">
                    {t("personalize.tabCustom")} · {settings.customThemes.length}
                  </p>
                  <div>
                    <input
                      ref={importRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void importTheme(file);
                        e.target.value = "";
                      }}
                    />
                    <Button
                      variant="outline"
                      icon={<Upload size={14} />}
                      onClick={() => importRef.current?.click()}
                    >
                      {t("personalize.importTheme")}
                    </Button>
                  </div>
                </div>
                {settings.customThemes.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted">
                    {t("personalize.noCustomThemes")}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {settings.customThemes.map((theme) => {
                      const active = settings.themeId === theme.id;
                      return (
                        <div
                          key={theme.id}
                          className={`rounded-[16px] border p-3 transition ${
                            active
                              ? "border-accent/70 shadow-[0_0_0_1px_rgb(var(--c-accent)/0.3)]"
                              : "border-white/[0.09]"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="h-10 w-10 shrink-0 rounded-[12px] border border-white/[0.15]"
                              style={{
                                background: `linear-gradient(135deg, ${theme.bg} 45%, ${theme.accent} 45%)`,
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{theme.name}</p>
                              <p className="text-[10px] capitalize text-muted">
                                {theme.cardStyle}
                              </p>
                            </div>
                            {active && <Check size={15} className="shrink-0 text-accent" />}
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <Button
                              variant="outline"
                              className="!px-2.5 !py-1 text-xs"
                              onClick={() => applyCustom(theme)}
                            >
                              {t("personalize.apply")}
                            </Button>
                            <IconButton
                              label={t("personalize.edit")}
                              onClick={() =>
                                setDraft({
                                  id: theme.id,
                                  name: theme.name,
                                  bg: theme.bg,
                                  surface: theme.surface,
                                  accent: theme.accent,
                                  text: theme.text,
                                  cardStyle: theme.cardStyle,
                                })
                              }
                            >
                              <Pencil size={14} />
                            </IconButton>
                            <IconButton
                              label={t("personalize.exportTheme")}
                              onClick={() => exportTheme(theme)}
                            >
                              <Download size={14} />
                            </IconButton>
                            <IconButton
                              label={t("personalize.deleteTheme")}
                              onClick={() => setDeletingTheme(theme)}
                            >
                              <Trash2 size={14} />
                            </IconButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <aside className="min-w-0 space-y-4 xl:sticky xl:top-0 xl:self-start">
          <div className="card relative overflow-hidden p-4">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-accent/10 blur-3xl"
            />
            <p className="relative mb-3 flex items-center gap-2 text-sm font-medium">
              <Sparkles size={14} className="text-accent" /> {t("personalize.preview")}
              <span className="ml-auto rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-300">
                Live
              </span>
            </p>
            <div className="relative">
              <LivePreview />
            </div>
          </div>

          <div className="card p-4">
            <p className="mb-3.5 flex items-center gap-2 text-sm font-medium">
              <Wand2 size={14} className="text-accent" /> {t("personalize.quickSettings")}
            </p>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs">
                  {settings.mode === "light" ? (
                    <Sun size={13} className="text-amber-400" />
                  ) : (
                    <Moon size={13} className="text-sky-400" />
                  )}
                  {t("personalize.mode")}
                </span>
                <div className="segmented">
                  <button
                    type="button"
                    onClick={() => void update({ mode: "dark" })}
                    className={`segmented-item ${settings.mode === "dark" ? "active active-accent" : ""}`}
                  >
                    {t("personalize.modeDark")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void update({ mode: "light" })}
                    className={`segmented-item ${settings.mode === "light" ? "active active-accent" : ""}`}
                  >
                    {t("personalize.modeLight")}
                  </button>
                </div>
              </div>

              <div>
                <label className="label">{t("personalize.accentColor")}</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {THEMES.map((theme) => {
                    const active = settings.accentColor.toLowerCase() === theme.accent;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        title={theme.name}
                        onClick={() =>
                          void update({ themeId: theme.id, accentColor: theme.accent })
                        }
                        className={`flex h-7 w-7 items-center justify-center rounded-full border border-white/20 shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_4px_10px_-5px_rgb(0_0_0/0.7)] transition hover:scale-110 ${
                          active
                            ? "ring-2 ring-white/85 ring-offset-2 ring-offset-[rgb(var(--c-surface))]"
                            : ""
                        }`}
                        style={{ backgroundColor: theme.accent }}
                      >
                        {active && (
                          <Check size={12} style={{ color: contrastText(theme.accent) }} />
                        )}
                      </button>
                    );
                  })}
                  <input
                    type="color"
                    aria-label={t("personalize.accentColor")}
                    value={/^#[0-9a-fA-F]{6}$/.test(settings.accentColor) ? settings.accentColor : "#ef4444"}
                    onChange={(e) =>
                      void update({ themeId: "custom", accentColor: e.target.value })
                    }
                    className="color-input !h-7 !w-7"
                  />
                </div>
              </div>

              <div className="space-y-3.5 border-t border-white/[0.07] pt-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
                    <span>{t("personalize.radius")}</span>
                    <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                      {settings.cardRadius}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={28}
                    value={settings.cardRadius}
                    onChange={(e) => void update({ cardRadius: Number(e.target.value) })}
                    className="w-full accent-[rgb(var(--c-accent))]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
                    <span>{t("personalize.glass")}</span>
                    <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                      {settings.glassBlur}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={settings.glassBlur}
                    onChange={(e) => void update({ glassBlur: Number(e.target.value) })}
                    className="w-full accent-[rgb(var(--c-accent))]"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
                    <span>{t("personalize.uiScale")}</span>
                    <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                      {settings.uiScale}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={130}
                    step={5}
                    value={settings.uiScale}
                    onChange={(e) => void update({ uiScale: Number(e.target.value) })}
                    className="w-full accent-[rgb(var(--c-accent))]"
                  />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-white/[0.07] pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs">{t("personalize.density")}</span>
                  <div className="segmented">
                    {(["comfortable", "compact"] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => void update({ density: d })}
                        className={`segmented-item ${settings.density === d ? "active active-accent" : ""}`}
                      >
                        {t(d === "comfortable" ? "personalize.comfortable" : "personalize.compact")}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs">{t("personalize.reduceMotion")}</span>
                  <Toggle
                    checked={settings.reduceMotion}
                    onChange={(reduceMotion) => void update({ reduceMotion })}
                    label={t("personalize.reduceMotion")}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs">{t("personalize.highContrast")}</span>
                  <Toggle
                    checked={settings.highContrast}
                    onChange={(highContrast) => void update({ highContrast })}
                    label={t("personalize.highContrast")}
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-white/[0.07] pt-4">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/60">
                  <Clock size={11} /> {t("personalize.format")}
                </p>
                <div>
                  <label className="label">{t("settings.dateFormat")}</label>
                  <select
                    value={settings.dateFormat}
                    onChange={(e) => void update({ dateFormat: e.target.value })}
                    className="input !py-1.5 text-xs"
                  >
                    <option value="yyyy-MM-dd">2026-12-29</option>
                    <option value="dd/MM/yyyy">29/12/2026</option>
                    <option value="MM/dd/yyyy">12/29/2026</option>
                    <option value="dd.MM.yyyy">29.12.2026</option>
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs">{t("settings.timeFormat")}</span>
                  <div className="segmented">
                    {(
                      [
                        ["HH:mm", "14:30"],
                        ["hh:mm a", "2:30 PM"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => void update({ timeFormat: value })}
                        className={`segmented-item ${
                          settings.timeFormat === value ? "active active-accent" : ""
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={deletingTheme !== null}
        title={t("personalize.deleteTheme")}
        text={deletingTheme?.name ?? ""}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeletingTheme(null)}
        onConfirm={() => {
          if (deletingTheme) void removeTheme(deletingTheme);
        }}
      />
    </div>
  );
}

function CardStylePreview({ cardStyle }: { cardStyle: CardStyle }) {
  const styles: Record<CardStyle, CSSProperties> = {
    default: {
      background: "linear-gradient(180deg, rgb(255 255 255 / 0.07), rgb(255 255 255 / 0.03)), rgb(var(--c-surface) / 0.7)",
      border: "1px solid rgb(255 255 255 / 0.1)",
      boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.08), 0 12px 26px -18px rgb(0 0 0 / 0.7)",
    },
    glass: {
      background: "linear-gradient(180deg, rgb(255 255 255 / 0.1), rgb(255 255 255 / 0.035)), rgb(var(--c-surface) / 0.45)",
      border: "1px solid rgb(255 255 255 / 0.14)",
      backdropFilter: "blur(10px) saturate(170%)",
      boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.16), 0 12px 26px -16px rgb(0 0 0 / 0.7)",
    },
    neumorphic: {
      background: "linear-gradient(145deg, rgb(var(--c-elevated) / 0.95), rgb(var(--c-surface) / 0.95))",
      border: "1px solid rgb(255 255 255 / 0.05)",
      boxShadow: "4px 4px 10px rgb(0 0 0 / 0.38), -4px -4px 10px rgb(255 255 255 / 0.05)",
    },
    flat: {
      background: "rgb(var(--c-surface) / 0.95)",
      border: "1px solid rgb(255 255 255 / 0.06)",
      boxShadow: "none",
    },
    frosted: {
      background: "linear-gradient(180deg, rgb(255 255 255 / 0.13), rgb(255 255 255 / 0.03)), rgb(var(--c-surface) / 0.55)",
      border: "1px solid rgb(255 255 255 / 0.16)",
      backdropFilter: "blur(16px) saturate(190%)",
      boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.2), 0 14px 28px -16px rgb(0 0 0 / 0.72)",
    },
    "soft-glow": {
      background: "linear-gradient(180deg, rgb(255 255 255 / 0.06), rgb(255 255 255 / 0.02)), rgb(var(--c-surface) / 0.6)",
      border: "1px solid rgb(var(--c-accent) / 0.35)",
      boxShadow: "0 0 0 1px rgb(var(--c-accent) / 0.1), 0 12px 28px -14px rgb(var(--c-accent) / 0.6)",
    },
  };
  return (
    <div className="flex h-24 items-center justify-center rounded-[12px] bg-[rgb(var(--c-bg))] p-3">
      <div className="w-full rounded-[10px] p-3" style={styles[cardStyle]}>
        <div className="mb-2 h-2 w-2/3 rounded-full bg-white/25" />
        <div className="mb-1.5 h-1.5 w-full rounded-full bg-white/10" />
        <div className="h-1.5 w-1/2 rounded-full bg-[rgb(var(--c-accent))]" />
      </div>
    </div>
  );
}

function SidebarStylePreview({ style }: { style: string }) {
  const backgrounds: Record<string, CSSProperties> = {
    glass: {
      background: "linear-gradient(180deg, rgb(255 255 255 / 0.08), rgb(255 255 255 / 0.03)), rgb(var(--c-bg) / 0.35)",
      border: "1px solid rgb(255 255 255 / 0.12)",
      boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.12), 0 14px 30px -18px rgb(0 0 0 / 0.7)",
    },
    solid: {
      background: "rgb(var(--c-surface) / 0.97)",
      border: "1px solid rgb(255 255 255 / 0.07)",
    },
    vivid: {
      background: "linear-gradient(180deg, rgb(var(--c-accent) / 0.35), rgb(var(--bg-glow-2) / 0.18) 50%, rgb(var(--c-bg) / 0.55))",
      border: "1px solid rgb(var(--c-accent) / 0.3)",
    },
    minimal: {
      background: "rgb(var(--c-bg) / 0.2)",
      border: "1px solid rgb(255 255 255 / 0.05)",
      boxShadow: "none",
    },
  };
  return (
    <div className="flex h-24 gap-2 overflow-hidden rounded-[12px] bg-[rgb(var(--c-bg))] p-2">
      <div className="w-12 rounded-[8px] p-2" style={backgrounds[style]}>
        <div className="mb-1.5 h-1.5 w-5 rounded-full bg-white/30" />
        <div className="mb-1 h-1.5 w-full rounded-full bg-[rgb(var(--c-accent))]" />
        <div className="mb-1 h-1.5 w-4/5 rounded-full bg-white/15" />
        <div className="h-1.5 w-4/5 rounded-full bg-white/15" />
      </div>
      <div className="flex-1 space-y-1.5 rounded-[8px] bg-white/[0.03] p-2">
        <div className="h-1.5 w-1/3 rounded-full bg-white/20" />
        <div className="h-8 w-full rounded-[6px] bg-white/[0.07]" />
        <div className="h-8 w-full rounded-[6px] bg-white/[0.05]" />
      </div>
    </div>
  );
}

function LivePreview() {
  const t = useT();
  return (
    <div className="overflow-hidden rounded-[16px] border border-white/[0.09] bg-[rgb(var(--c-bg))] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
        <span className="flex items-center gap-1.5">
          <img src="/icon.png" alt="" className="h-3.5 w-3.5 rounded-[4px]" />
          <span className="text-[8px] font-semibold tracking-[0.28em] text-content/80">ZYRA</span>
        </span>
        <span className="flex items-center gap-1 rounded-full border border-white/[0.09] bg-white/[0.05] px-2 py-0.5 text-[8px] text-muted">
          {t("personalize.preview")}
        </span>
      </div>
      <div className="flex gap-2 p-2.5">
        <div className="sidebar-glass w-[74px] shrink-0 !rounded-[12px] p-2">
          <div className="mb-2 h-1.5 w-8 rounded-full bg-white/25" />
          <div className="mb-1.5 flex items-center gap-1.5 rounded-[7px] bg-white/[0.1] px-1.5 py-1">
            <span className="h-2 w-2 rounded-[3px] bg-[rgb(var(--c-accent))]" />
            <span className="h-1.5 w-9 rounded-full bg-white/25" />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="mb-1 flex items-center gap-1.5 px-1.5 py-1">
              <span className="h-2 w-2 rounded-[3px] bg-white/15" />
              <span className="h-1.5 w-8 rounded-full bg-white/12" />
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <p
                className="text-gradient text-[15px] font-semibold leading-none tracking-tight"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                Dashboard
              </p>
              <p className="mt-1 text-[8px] text-muted">Hoy es un gran día</p>
            </div>
            <span className="rounded-[7px] px-2 py-1 text-[8px] font-medium accent-fg" style={{ backgroundImage: "linear-gradient(180deg, rgb(var(--c-accent) / 0.95), rgb(var(--c-accent)))" }}>
              {t("common.new")}
            </span>
          </div>
          <div className="card !rounded-[13px] p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-medium">Tareas de hoy</span>
              <span className="chip !px-1.5 !py-0 !text-[7px]">3/5</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div className="h-full w-3/5 rounded-full bg-[rgb(var(--c-accent))]" />
            </div>
            <div className="mt-2 space-y-1">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full border border-white/25" />
                  <span className={`h-1.5 rounded-full bg-white/20 ${i === 0 ? "w-3/4" : "w-1/2"}`} />
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="card !rounded-[13px] p-2.5">
              <span className="text-[8px] text-muted">Focus</span>
              <p className="mt-0.5 text-[15px] font-semibold leading-none">25:00</p>
            </div>
            <div className="card !rounded-[13px] p-2.5">
              <span className="text-[8px] text-muted">Notas</span>
              <p className="mt-0.5 text-[15px] font-semibold leading-none">12</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex-1 rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[8px] text-muted">
              {t("common.search")}...
            </span>
            <span className="rounded-[8px] bg-white/[0.06] px-2 py-1 text-[8px] text-muted">Ctrl K</span>
          </div>
        </div>
      </div>
    </div>
  );
}

