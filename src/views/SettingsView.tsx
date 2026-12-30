import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Palette,
  Languages,
  User,
  Bell,
  SlidersHorizontal,
  Timer,
  CloudSun,
  Database,
  Info,
  Download,
  Upload,
  FileJson,
  RotateCcw,
  Check,
  Keyboard,
  Image as ImageIcon,
  X,
  Moon,
  Sun,
  ShieldCheck,
  Lock,
  KeyRound,
  Monitor,
  Sparkles,
  RefreshCw,
  Download as DownloadIcon,
  Rocket,
  Volume2,
  BellRing,
} from "lucide-react";
import { useUpdateStore } from "../stores/updateStore";
import { APP_VERSION } from "../lib/changelog";
import { isTauri } from "../lib/env";
import { decryptJson, encryptJson, hashPin, randomSalt, type EncryptedBackup } from "../lib/crypto";
import { useT, LANGUAGES, type TKey } from "../lib/i18n";
import {
  SHORTCUT_ACTIONS,
  comboFromEvent,
  defaultShortcuts,
  type ShortcutAction,
} from "../lib/shortcuts";
import {
  BACKGROUNDS,
  THEMES,
  contrastText,
  hexToRgbString,
} from "../lib/themes";
import { useSettingsStore } from "../stores/settingsStore";
import { useAuthStore } from "../stores/authStore";
import { repo } from "../lib/repo";
import { hydrateAll } from "../stores/hydrate";
import { importLegacyData } from "../lib/legacyImport";
import { syncFocusDurations } from "../stores/focusStore";
import { syncNow } from "../sync/syncEngine";
import {
  requestNotificationPermission,
  sendNotification,
  playChime,
} from "../lib/notify";
import { nowISO, todayISO } from "../lib/date";
import { useUiStore } from "../stores/uiStore";
import {
  Button,
  ConfirmDialog,
  Modal,
  PageHeader,
  Toggle,
} from "../components/ui";
import type { Language } from "../types";

const SHORTCUT_LABELS: Record<ShortcutAction, TKey> = {
  search: "sc.search",
  newTask: "sc.newTask",
  toggleSidebar: "sc.toggleSidebar",
  focusMode: "sc.focusMode",
  dashboard: "sc.dashboard",
  calendar: "sc.calendar",
  notes: "sc.notes",
};

function ShortcutInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (combo: string) => void;
}) {
  const t = useT();
  const [recording, setRecording] = useState(false);
  return (
    <input
      data-shortcut-recorder
      readOnly
      aria-label={value}
      value={recording ? t("settings.recording") : value || t("sc.empty")}
      onFocus={() => setRecording(true)}
      onBlur={() => setRecording(false)}
      onClick={(e) => (e.target as HTMLInputElement).select()}
      onKeyDown={(e) => {
        if (!recording) return;
        if (e.key === "Escape") {
          e.preventDefault();
          (e.target as HTMLInputElement).blur();
          return;
        }
        const combo = comboFromEvent(e.nativeEvent);
        if (!combo) return;
        e.preventDefault();
        e.stopPropagation();
        onChange(combo);
        (e.target as HTMLInputElement).blur();
      }}
      className={`input w-[150px] cursor-pointer text-center text-xs ${
        recording ? "border-accent/60 shadow-[0_0_0_3px_rgb(var(--c-accent)/0.16)]" : ""
      }`}
    />
  );
}

const ALLOWED_COLLECTIONS = new Set([
  "settings",
  "stats",
  "tasks",
  "projects",
  "projectCards",
  "notes",
  "quickNotes",
  "noteGroups",
  "calendarEvents",
  "goals",
  "reminders",
  "focusSessions",
  "achievements",
  "notifications",
  "habits",
  "habitCompletions",
]);

function SectionCard({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function SettingsView() {
  const t = useT();
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const session = useAuthStore((s) => s.session);
  const toast = useUiStore((s) => s.toast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPw, setExportPw] = useState("");
  const [pinOpen, setPinOpen] = useState(false);
  const [pinValue, setPinValue] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinError, setPinError] = useState<TKey | null>(null);
  const [autostart, setAutostart] = useState(false);
  const [appVersion, setAppVersion] = useState(APP_VERSION);
  const updateStatus = useUpdateStore((s) => s.status);
  const updateVersion = useUpdateStore((s) => s.version);
  const updateProgress = useUpdateStore((s) => s.progress);
  const updateError = useUpdateStore((s) => s.error);
  const checkUpdates = useUpdateStore((s) => s.check);
  const installUpdate = useUpdateStore((s) => s.install);

  const testSound = () => {
    if (!settings.soundsEnabled) {
      toast(t("settings.testSoundHint"), "info");
      return;
    }
    void playChime("reminder");
  };

  const testNotification = async () => {
    if (!settings.notifications) {
      toast(t("settings.notificationsDisabledHint"), "info");
      return;
    }
    if (settings.soundsEnabled) void playChime("reminder");
    await requestNotificationPermission();
    await sendNotification(
      t("settings.testNotificationTitle"),
      t("settings.testNotificationBody"),
    );
    toast(t("settings.testSent"), "success");
  };

  const updateStatusText = (() => {
    switch (updateStatus) {
      case "checking":
        return t("update.checking");
      case "up-to-date":
        return t("update.upToDate");
      case "available":
        return t("update.available", { version: updateVersion ?? "" });
      case "downloading":
        return t("update.downloading", { progress: updateProgress });
      case "installing":
        return t("update.restarting");
      case "error":
        return `${t("update.error")}${updateError ? `: ${updateError}` : ""}`;
      case "unconfigured":
        return t("update.unconfigured");
      default:
        return t("update.currentVersion");
    }
  })();

  useEffect(() => {
    if (!isTauri()) return;
    import("@tauri-apps/api/app")
      .then((m) => m.getVersion())
      .then((v) => setAppVersion(v))
      .catch(() => {
        /* ignore */
      });
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    import("@tauri-apps/plugin-autostart")
      .then((m) => m.isEnabled())
      .then((enabled) => setAutostart(enabled))
      .catch(() => {
        /* ignore */
      });
  }, []);

  const toggleAutostart = async (enabled: boolean) => {
    if (!isTauri()) {
      toast(t("settings.autostartFailed"), "error");
      return;
    }
    try {
      const m = await import("@tauri-apps/plugin-autostart");
      if (enabled) await m.enable();
      else await m.disable();
      setAutostart(enabled);
    } catch {
      toast(t("settings.autostartFailed"), "error");
    }
  };

  const savePin = async () => {
    if (!/^\d{4,6}$/.test(pinValue)) {
      setPinError("settings.pinInvalid");
      return;
    }
    if (pinValue !== pinConfirm) {
      setPinError("settings.pinMismatch");
      return;
    }
    const salt = randomSalt();
    const hash = await hashPin(pinValue, salt);
    await update({ pinEnabled: true, pinSalt: salt, pinHash: hash });
    setPinOpen(false);
    setPinValue("");
    setPinConfirm("");
    setPinError(null);
    toast(t("settings.pinSet"), "success");
  };

  const disablePin = async () => {
    await update({ pinEnabled: false, pinSalt: "", pinHash: "" });
    toast(t("settings.pinDisabled"), "info");
  };

  const onWallpaperPicked = (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      toast(t("settings.wallpaperTooBig"), "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void update({ wallpaperImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const setShortcut = async (action: ShortcutAction, combo: string) => {
    const shortcuts = useSettingsStore.getState().settings.shortcuts;
    const conflict = SHORTCUT_ACTIONS.some(
      (a) => a !== action && (shortcuts[a] ?? "").toLowerCase() === combo.toLowerCase(),
    );
    if (conflict) {
      toast(t("settings.shortcutConflict"), "error");
      return;
    }
    await update({ shortcuts: { ...shortcuts, [action]: combo } });
    toast(t("settings.shortcutUpdated"), "success");
  };

  const exportData = async (password?: string) => {
    const raw = await repo.getAllRaw();
    const items = raw
      .filter((i) => i.deletedAt === null)
      .map((i) => ({ collection: i.collection, id: i.id, data: i.data }));
    const backup = {
      app: "zyra",
      version: 2,
      exportedAt: nowISO(),
      items,
    };
    const payload = password ? await encryptJson(backup, password) : backup;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zyra-backup-${todayISO()}${password ? "-encrypted" : ""}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
    setExportPw("");
    toast(t("toast.exported"), "success");
  };

  const importBackup = async (file: File) => {
    try {
      const text = await file.text();
      let parsed = JSON.parse(text) as {
        app?: string;
        encrypted?: boolean;
        items?: { collection?: string; id?: string; data?: unknown }[];
      };
      if (parsed.encrypted) {
        const pw = window.prompt(t("settings.backupPassword"));
        if (!pw) return;
        try {
          parsed = (await decryptJson(parsed as unknown as EncryptedBackup, pw)) as typeof parsed;
        } catch {
          toast(t("settings.backupWrongPassword"), "error");
          return;
        }
      }
      if (parsed.app !== "zyra" || !Array.isArray(parsed.items)) {
        throw new Error("invalid");
      }
      for (const item of parsed.items) {
        if (
          !item?.collection ||
          !item?.id ||
          !ALLOWED_COLLECTIONS.has(item.collection) ||
          item.data === undefined
        ) {
          continue;
        }
        await repo.put(item.collection, item.id, item.data);
      }
      await hydrateAll();
      toast(t("settings.imported"), "success");
    } catch {
      toast(t("settings.invalidFile"), "error");
    }
  };

  const importLegacy = async () => {
    const ok = await importLegacyData();
    toast(ok ? t("settings.importLegacyDone") : t("settings.importLegacyNone"), ok ? "success" : "info");
  };

  const resetAll = async () => {
    if (session) {
      await repo.setMeta(`sync:last:${session.userId}`, "0");
    }
    await repo.clearItems();
    toast(t("settings.resetDone"), "success");
    if (session) void syncNow();
  };

  const updateFocus = async (
    key: "focusWorkMinutes" | "focusShortBreakMinutes" | "focusLongBreakMinutes" | "focusLongBreakEvery",
    value: string,
  ) => {
    const num = Math.max(1, Math.round(Number(value) || 1));
    await update({ [key]: num });
    if (key !== "focusLongBreakEvery") syncFocusDurations();
  };

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Palette size={20} />} title={t("settings.title")} subtitle={t("settings.subtitle")} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <SectionCard icon={<Palette size={16} />} title={t("settings.appearance")}>
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.035] px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-xs font-medium">
                {settings.mode === "light" ? (
                  <Sun size={14} className="text-amber-400" />
                ) : (
                  <Moon size={14} className="text-sky-400" />
                )}
                {t("settings.mode")}
              </span>
              <div className="segmented">
                <button
                  type="button"
                  onClick={() => void update({ mode: "dark" })}
                  className={`segmented-item flex items-center gap-1.5 ${
                    settings.mode === "dark" ? "active active-accent" : ""
                  }`}
                >
                  <Moon size={12} /> {t("settings.modeDark")}
                </button>
                <button
                  type="button"
                  onClick={() => void update({ mode: "light" })}
                  className={`segmented-item flex items-center gap-1.5 ${
                    settings.mode === "light" ? "active active-accent" : ""
                  }`}
                >
                  <Sun size={12} /> {t("settings.modeLight")}
                </button>
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="label mb-0">{t("settings.theme")}</label>
                <span className="text-[11px] text-muted/80">
                  {THEMES.find((th) => th.accent === settings.accentColor)?.name ??
                    settings.accentColor.toUpperCase()}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-3">
                {THEMES.map((theme) => {
                  const active = settings.accentColor.toLowerCase() === theme.accent;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      title={theme.name}
                      onClick={() => void update({ themeId: theme.id, accentColor: theme.accent })}
                      className={`group flex flex-col items-center gap-1.5 transition ${
                        active ? "" : "hover:-translate-y-0.5"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full border border-white/20 shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_6px_14px_-6px_rgb(0_0_0/0.7)] transition ${
                          active ? "ring-2 ring-white/90 ring-offset-2 ring-offset-[rgb(var(--c-surface))]" : ""
                        }`}
                        style={{ backgroundColor: theme.accent }}
                      >
                        {active && <Check size={14} style={{ color: contrastText(theme.accent) }} />}
                      </span>
                      <span
                        className={`text-[9px] font-medium tracking-wide transition ${
                          active ? "text-content" : "text-muted/70 group-hover:text-content"
                        }`}
                      >
                        {theme.name}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.035] px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-medium">{t("settings.customColor")}</p>
                  <p className="text-[10px] text-muted/80">{settings.accentColor.toUpperCase()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-7 w-7 rounded-full border border-white/20"
                    style={{ backgroundColor: settings.accentColor }}
                  />
                  <input
                    type="color"
                    aria-label={t("settings.customColor")}
                    value={/^#[0-9a-fA-F]{6}$/.test(settings.accentColor) ? settings.accentColor : "#ef4444"}
                    onChange={(e) => void update({ themeId: "custom", accentColor: e.target.value })}
                    className="color-input"
                  />
                </div>
              </div>
            </div>
            <div>
              <label className="label">{t("settings.background")}</label>
              <div className="grid grid-cols-4 gap-2">
                {BACKGROUNDS.map((bg) => {
                  const accentRgb = hexToRgbString(settings.accentColor);
                  const glow2Rgb = hexToRgbString(
                    THEMES.find((th) => th.id === settings.themeId)?.glow2 ?? "#8b5cf6",
                  );
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => void update({ backgroundId: bg.id })}
                      className={`rounded-[12px] border p-2 text-[10px] transition ${
                        settings.backgroundId === bg.id
                          ? "border-accent/70 bg-accent/[0.06] text-content"
                          : "border-white/[0.085] text-muted hover:border-white/[0.18]"
                      }`}
                    >
                      <span
                        className="mb-1.5 block h-9 w-full rounded-[8px]"
                        style={{
                          background: `linear-gradient(135deg, rgb(${bg.bg.join(",")}), rgb(${bg.elevated.join(",")}))`,
                          boxShadow: `inset 0 0 18px rgb(${accentRgb} / 0.4), inset 0 0 32px rgb(${glow2Rgb} / 0.22)`,
                        }}
                      />
                      {bg.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="label mb-0">{t("settings.fontSize")}</label>
                <span className="text-xs text-muted">{settings.fontSize}px</span>
              </div>
              <input
                type="range"
                min={12}
                max={18}
                value={settings.fontSize}
                onChange={(e) => void update({ fontSize: Number(e.target.value) })}
                className="w-full accent-[rgb(var(--c-accent))]"
              />
            </div>
            <div>
              <label className="label">{t("settings.density")}</label>
              <div className="segmented w-fit">
                {(["comfortable", "compact"] as const).map((density) => (
                  <button
                    key={density}
                    type="button"
                    onClick={() => void update({ density })}
                    className={`segmented-item px-3 py-1.5 ${
                      settings.density === density ? "active active-accent" : ""
                    }`}
                  >
                    {t(density === "comfortable" ? "settings.comfortable" : "settings.compact")}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="label mb-0">{t("settings.glassBlur")}</label>
                <span className="text-xs text-muted">{settings.glassBlur}px</span>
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
              <label className="label">{t("settings.wallpaper")}</label>
              <div className="flex items-center gap-3 rounded-[14px] border border-white/[0.07] bg-white/[0.035] p-3">
                <div
                  className="h-16 w-24 shrink-0 overflow-hidden rounded-[10px] border border-white/[0.1] bg-cover bg-center"
                  style={{
                    backgroundImage: settings.wallpaperImage
                      ? `url("${settings.wallpaperImage}")`
                      : "linear-gradient(135deg, rgb(var(--c-surface)), rgb(var(--c-elevated)))",
                  }}
                >
                  {!settings.wallpaperImage && (
                    <div className="flex h-full w-full items-center justify-center text-muted/50">
                      <ImageIcon size={18} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted">{t("settings.wallpaperHint")}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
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
          </div>
        </SectionCard>

        <div className="space-y-5">
          <SectionCard icon={<Languages size={16} />} title={t("settings.language")}>
            <select
              value={settings.language}
              onChange={(e) => void update({ language: e.target.value as Language })}
              className="input"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
          </SectionCard>

          <SectionCard icon={<User size={16} />} title={t("settings.profile")}>
            <label className="label">{t("settings.username")}</label>
            <input
              value={settings.username}
              onChange={(e) => void update({ username: e.target.value })}
              className="input"
            />
          </SectionCard>

          <SectionCard icon={<Bell size={16} />} title={t("settings.notifications")}>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">{t("settings.notifications")}</span>
                <Toggle
                  checked={settings.notifications}
                  onChange={(notifications) => {
                    if (notifications) void requestNotificationPermission();
                    void update({ notifications });
                  }}
                  label={t("settings.notifications")}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">{t("settings.sounds")}</span>
                <Toggle
                  checked={settings.soundsEnabled}
                  onChange={(soundsEnabled) => void update({ soundsEnabled })}
                  label={t("settings.sounds")}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.085] pt-3">
                <Button
                  variant="outline"
                  className="!px-2.5 !py-1.5 text-xs"
                  icon={<Volume2 size={13} />}
                  onClick={testSound}
                >
                  {t("settings.testSound")}
                </Button>
                <Button
                  variant="outline"
                  className="!px-2.5 !py-1.5 text-xs"
                  icon={<BellRing size={13} />}
                  onClick={() => void testNotification()}
                >
                  {t("settings.testNotification")}
                </Button>
              </div>
              <p className="text-[11px] leading-relaxed text-muted/80">
                {t("settings.notificationsHint")}
              </p>
            </div>
          </SectionCard>

          <SectionCard icon={<CloudSun size={16} />} title={t("dashboard.weather")}>
            <label className="label">{t("settings.weatherCity")}</label>
            <input
              value={settings.weatherCity}
              onChange={(e) => void update({ weatherCity: e.target.value })}
              placeholder={t("settings.weatherCityPlaceholder")}
              className="input"
            />
          </SectionCard>
        </div>

        <SectionCard icon={<SlidersHorizontal size={16} />} title={t("settings.productivity")}>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t("settings.dailyGoal")}</label>
              <input
                type="number"
                min={1}
                value={settings.dailyGoalMinutes}
                onChange={(e) =>
                  void update({ dailyGoalMinutes: Math.max(1, Number(e.target.value) || 1) })
                }
                className="input"
              />
            </div>
            <div>
              <label className="label">{t("settings.workStart")}</label>
              <input
                type="time"
                value={settings.workStartTime}
                onChange={(e) => void update({ workStartTime: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label className="label">{t("settings.workEnd")}</label>
              <input
                type="time"
                value={settings.workEndTime}
                onChange={(e) => void update({ workEndTime: e.target.value })}
                className="input"
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard icon={<Timer size={16} />} title={t("settings.focus")}>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t("focus.workDuration")}</label>
              <input
                type="number"
                min={1}
                value={settings.focusWorkMinutes}
                onChange={(e) => void updateFocus("focusWorkMinutes", e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">{t("focus.shortBreakDuration")}</label>
              <input
                type="number"
                min={1}
                value={settings.focusShortBreakMinutes}
                onChange={(e) => void updateFocus("focusShortBreakMinutes", e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">{t("focus.longBreakDuration")}</label>
              <input
                type="number"
                min={1}
                value={settings.focusLongBreakMinutes}
                onChange={(e) => void updateFocus("focusLongBreakMinutes", e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">{t("focus.longBreakEvery")}</label>
              <input
                type="number"
                min={1}
                value={settings.focusLongBreakEvery}
                onChange={(e) => void updateFocus("focusLongBreakEvery", e.target.value)}
                className="input"
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard icon={<Database size={16} />} title={t("settings.data")}>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm">{t("settings.exportData")}</p>
                <p className="text-[11px] text-muted">{t("settings.exportDataHint")}</p>
              </div>
              <Button variant="outline" icon={<Download size={14} />} onClick={() => setExportOpen(true)}>
                {t("common.export")}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm">{t("settings.importData")}</p>
                <p className="text-[11px] text-muted">{t("settings.importDataHint")}</p>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void importBackup(file);
                    e.target.value = "";
                  }}
                />
                <Button
                  variant="outline"
                  icon={<Upload size={14} />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t("common.import")}
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm">{t("settings.importLegacy")}</p>
                <p className="text-[11px] text-muted">{t("settings.importLegacyHint")}</p>
              </div>
              <Button variant="outline" icon={<FileJson size={14} />} onClick={() => void importLegacy()}>
                {t("common.import")}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-white/[0.085] pt-3">
              <div>
                <p className="text-sm text-red-400">{t("settings.resetData")}</p>
                <p className="text-[11px] text-muted">{t("settings.resetDataHint")}</p>
              </div>
              <Button variant="danger" icon={<RotateCcw size={14} />} onClick={() => setConfirmReset(true)}>
                {t("common.reset")}
              </Button>
            </div>
          </div>
        </SectionCard>

        <SectionCard icon={<Info size={16} />} title={t("settings.about")}>
          <div className="flex items-center gap-4">
            <img src="/icon.png" alt="ZYRA" className="h-14 w-14 rounded-2xl" />
            <div>
              <p className="text-lg font-semibold tracking-tight">ZYRA</p>
              <p className="text-xs text-muted">
                {t("settings.version")} {appVersion} · {t("settings.tagline")}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.085] pt-4">
            <div className="min-w-0">
              <p className="text-sm">{t("update.check")}</p>
              <p
                className={`mt-0.5 break-words text-[11px] ${
                  updateStatus === "error" ? "text-red-400" : "text-muted"
                }`}
              >
                {updateStatusText}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {updateStatus === "available" && (
                <Button
                  icon={<DownloadIcon size={14} />}
                  onClick={() => void installUpdate()}
                >
                  {t("update.install")}
                </Button>
              )}
              {(updateStatus === "downloading" || updateStatus === "installing") && (
                <Button variant="outline" disabled icon={<Rocket size={14} />}>
                  {updateStatus === "installing"
                    ? t("update.restarting")
                    : t("update.downloading", { progress: updateProgress })}
                </Button>
              )}
              <Button
                variant="outline"
                icon={<RefreshCw size={14} className={updateStatus === "checking" ? "animate-spin" : ""} />}
                disabled={updateStatus === "checking" || updateStatus === "downloading" || updateStatus === "installing"}
                onClick={() => void checkUpdates(false)}
              >
                {t("update.check")}
              </Button>
            </div>
          </div>
        </SectionCard>

        <div className="xl:col-span-2">
          <SectionCard icon={<Keyboard size={16} />} title={t("settings.shortcuts")}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">{t("settings.shortcutsHint")}</p>
              <Button
                variant="outline"
                icon={<RotateCcw size={13} />}
                onClick={() => void update({ shortcuts: defaultShortcuts() })}
              >
                {t("settings.resetShortcuts")}
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SHORTCUT_ACTIONS.map((action) => (
                <div
                  key={action}
                  className="flex items-center justify-between gap-3 rounded-[13px] border border-white/[0.07] bg-white/[0.035] px-3.5 py-2.5"
                >
                  <span className="text-sm">{t(SHORTCUT_LABELS[action])}</span>
                  <ShortcutInput
                    value={settings.shortcuts[action] ?? ""}
                    onChange={(combo) => void setShortcut(action, combo)}
                  />
                </div>
              ))}
            </div>
          </SectionCard>
        </div>

        <div className="xl:col-span-2">
          <SectionCard icon={<ShieldCheck size={16} />} title={t("settings.security")}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-accent/[0.12] text-accent">
                  <Lock size={16} />
                </span>
                <div>
                  <p className="text-sm font-medium">{t("settings.pinLock")}</p>
                  <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-muted">
                    {t("settings.pinLockHint")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {settings.pinEnabled ? (
                  <>
                    <Button
                      variant="outline"
                      icon={<KeyRound size={14} />}
                      onClick={() => {
                        setPinValue("");
                        setPinConfirm("");
                        setPinError(null);
                        setPinOpen(true);
                      }}
                    >
                      {t("settings.changePin")}
                    </Button>
                    <Button
                      variant="outline"
                      icon={<Lock size={14} />}
                      onClick={() => {
                        useUiStore.getState().setLocked(true);
                        toast(t("settings.lockedNow"), "info");
                      }}
                    >
                      {t("settings.lockNow")}
                    </Button>
                    <Button variant="danger" onClick={() => void disablePin()}>
                      {t("settings.disablePin")}
                    </Button>
                  </>
                ) : (
                  <Button
                    icon={<KeyRound size={14} />}
                    onClick={() => {
                      setPinValue("");
                      setPinConfirm("");
                      setPinError(null);
                      setPinOpen(true);
                    }}
                  >
                    {t("settings.setPin")}
                  </Button>
                )}
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="xl:col-span-2">
          <SectionCard icon={<Monitor size={16} />} title={t("settings.system")}>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm">{t("settings.closeToTray")}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {t("settings.closeToTrayHint")}
                  </p>
                </div>
                <Toggle
                  checked={settings.closeToTray}
                  onChange={(closeToTray) => void update({ closeToTray })}
                  label={t("settings.closeToTray")}
                />
              </div>

              <div className="flex items-start justify-between gap-4 border-t border-white/[0.085] pt-4">
                <div>
                  <p className="text-sm">{t("settings.startWithWindows")}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {t("settings.startWithWindowsHint")}
                  </p>
                </div>
                <Toggle
                  checked={autostart}
                  onChange={(enabled) => void toggleAutostart(enabled)}
                  label={t("settings.startWithWindows")}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="label mb-0">{t("settings.uiScale")}</label>
                    <span className="text-xs text-muted">{settings.uiScale}%</span>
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
                <div>
                  <label className="label">{t("settings.dateFormat")}</label>
                  <select
                    value={settings.dateFormat}
                    onChange={(e) => void update({ dateFormat: e.target.value })}
                    className="input"
                  >
                    <option value="yyyy-MM-dd">2026-12-29</option>
                    <option value="dd/MM/yyyy">29/12/2026</option>
                    <option value="MM/dd/yyyy">12/29/2026</option>
                    <option value="dd.MM.yyyy">29.12.2026</option>
                  </select>
                </div>
                <div>
                  <label className="label">{t("settings.timeFormat")}</label>
                  <div className="segmented w-fit">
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
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.035] px-3 py-2">
                    <span className="text-[11px]">{t("settings.reduceMotion")}</span>
                    <Toggle
                      checked={settings.reduceMotion}
                      onChange={(reduceMotion) => void update({ reduceMotion })}
                      label={t("settings.reduceMotion")}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.035] px-3 py-2">
                    <span className="text-[11px]">{t("settings.highContrast")}</span>
                    <Toggle
                      checked={settings.highContrast}
                      onChange={(highContrast) => void update({ highContrast })}
                      label={t("settings.highContrast")}
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-white/[0.085] pt-3">
                <Button
                  variant="outline"
                  icon={<Sparkles size={14} />}
                  onClick={() => useUiStore.getState().setView("personalize")}
                >
                  {t("settings.openPersonalize")}
                </Button>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      <Modal
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        title={settings.pinEnabled ? t("settings.changePin") : t("settings.setPin")}
        widthClass="max-w-sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPinOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={() => void savePin()}>{t("common.save")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="label">{t("settings.pinNew")}</label>
            <input
              autoFocus
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinValue}
              onChange={(e) => {
                setPinValue(e.target.value.replace(/\D/g, "").slice(0, 6));
                setPinError(null);
              }}
              className="input text-center text-lg tracking-[0.4em]"
            />
          </div>
          <div>
            <label className="label">{t("settings.confirmPin")}</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinConfirm}
              onChange={(e) => {
                setPinConfirm(e.target.value.replace(/\D/g, "").slice(0, 6));
                setPinError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void savePin();
              }}
              className="input text-center text-lg tracking-[0.4em]"
            />
          </div>
          {pinError && <p className="text-xs text-red-400">{t(pinError)}</p>}
        </div>
      </Modal>

      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={t("settings.exportTitle")}
        widthClass="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setExportOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="outline" onClick={() => void exportData()}>
              {t("settings.exportPlain")}
            </Button>
            <Button
              disabled={exportPw.length < 4}
              onClick={() => void exportData(exportPw)}
            >
              {t("settings.exportEncrypted")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-muted">{t("settings.exportHint")}</p>
          <div>
            <label className="label">{t("settings.encryptPassword")}</label>
            <input
              type="password"
              value={exportPw}
              onChange={(e) => setExportPw(e.target.value)}
              className="input"
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmReset}
        title={t("settings.resetConfirmTitle")}
        text={t("settings.resetConfirmText")}
        confirmLabel={t("common.reset")}
        cancelLabel={t("common.cancel")}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => void resetAll()}
      />
    </div>
  );
}
