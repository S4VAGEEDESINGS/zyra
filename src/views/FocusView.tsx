import { useEffect, useMemo, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Timer,
  Settings2,
  Flame,
  Maximize2,
  Minimize2,
  Headphones,
  Volume2,
} from "lucide-react";
import type { FocusMode } from "../types";
import { useT, type TKey } from "../lib/i18n";
import { formatTimer, todayISO } from "../lib/date";
import { useFocusStore, syncFocusDurations } from "../stores/focusStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { AMBIENT_SOUNDS, startAmbient, stopAmbient, type AmbientId } from "../lib/ambient";
import { Button, PageHeader, ProgressBar, Toggle } from "../components/ui";

const MODE_COLOR: Record<FocusMode, string> = {
  work: "rgb(var(--c-accent))",
  shortBreak: "#10b981",
  longBreak: "#0ea5e9",
};

const MODE_LABEL = {
  work: "focus.work",
  shortBreak: "focus.shortBreak",
  longBreak: "focus.longBreak",
} as const;

export function FocusView() {
  const t = useT();
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.update);

  const mode = useFocusStore((s) => s.mode);
  const running = useFocusStore((s) => s.running);
  const secondsLeft = useFocusStore((s) => s.secondsLeft);
  const totalSeconds = useFocusStore((s) => s.totalSeconds);
  const cycleCount = useFocusStore((s) => s.cycleCount);
  const sessions = useFocusStore((s) => s.sessions);
  const setMode = useFocusStore((s) => s.setMode);
  const start = useFocusStore((s) => s.start);
  const pause = useFocusStore((s) => s.pause);
  const reset = useFocusStore((s) => s.reset);
  const skip = useFocusStore((s) => s.skip);
  const zenMode = useUiStore((s) => s.zenMode);
  const setZenMode = useUiStore((s) => s.setZenMode);
  const [ambient, setAmbient] = useState<AmbientId>("off");
  const [volume, setVolume] = useState(0.4);

  useEffect(() => {
    startAmbient(ambient, volume);
    return () => stopAmbient();
  }, [ambient, volume]);

  useEffect(() => {
    return () => stopAmbient();
  }, []);

  const today = todayISO();
  const todaySessions = useMemo(
    () => sessions.filter((s) => s.mode === "work" && s.completedAt.slice(0, 10) === today),
    [sessions, today],
  );
  const todayMinutes = todaySessions.reduce((sum, s) => sum + s.minutes, 0);
  const goalPct = settings.dailyGoalMinutes > 0 ? todayMinutes / settings.dailyGoalMinutes : 0;

  const size = 272;
  const radius = 118;
  const circumference = 2 * Math.PI * radius;
  const progress = totalSeconds > 0 ? secondsLeft / totalSeconds : 1;
  const dashOffset = circumference * (1 - progress);
  const color = MODE_COLOR[mode];

  const updateDuration = async (
    key: "focusWorkMinutes" | "focusShortBreakMinutes" | "focusLongBreakMinutes" | "focusLongBreakEvery",
    value: string,
  ) => {
    const num = Math.max(1, Math.round(Number(value) || 1));
    await updateSettings({ [key]: num });
    if (key !== "focusLongBreakEvery") syncFocusDurations();
  };

  const modes: FocusMode[] = ["work", "shortBreak", "longBreak"];

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<Timer size={20} />}
        title={t("focus.title")}
        subtitle={t("focus.subtitle")}
        actions={
          <Button
            variant="outline"
            icon={zenMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            onClick={() => setZenMode(!zenMode)}
          >
            {zenMode ? t("focus.exitZen") : t("focus.zen")}
          </Button>
        }
      />

      <div className={`grid grid-cols-1 gap-5 ${zenMode ? "mx-auto max-w-2xl" : "xl:grid-cols-[1.3fr_1fr]"}`}>
        <div className="card relative flex flex-col items-center overflow-hidden p-6">
          <div className="focus-aura" aria-hidden="true" />
          <div className="segmented mb-6">
            {modes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`segmented-item px-4 py-2 ${mode === m ? "active" : ""}`}
                style={
                  mode === m
                    ? {
                        backgroundColor: MODE_COLOR[m],
                        color:
                          m === "work"
                            ? "rgb(var(--c-accent-fg))"
                            : "#ffffff",
                        boxShadow: `0 8px 22px -10px ${MODE_COLOR[m]}, inset 0 1px 0 rgb(255 255 255 / 0.25)`,
                      }
                    : undefined
                }
              >
                {t(MODE_LABEL[m])}
              </button>
            ))}
          </div>

          <div className="relative flex items-center justify-center">
            <svg width={size} height={size} className="-rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="rgb(var(--c-line))"
                strokeWidth={10}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: "stroke-dashoffset 0.6s linear" }}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span
                className={`text-5xl font-semibold tabular-nums tracking-tight ${
                  running && secondsLeft <= 30 ? "focus-final" : ""
                }`}
              >
                {formatTimer(secondsLeft)}
              </span>
              <span className="mt-1 text-xs uppercase tracking-widest text-muted">
                {t(MODE_LABEL[mode])}
              </span>
              <div className="mt-3 flex items-center gap-1.5">
                {Array.from({ length: Math.max(1, settings.focusLongBreakEvery) }, (_, i) => (
                  <span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        i < cycleCount % Math.max(1, settings.focusLongBreakEvery)
                          ? color
                          : "rgb(var(--c-line))",
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <Button
              variant="outline"
              icon={<RotateCcw size={15} />}
              onClick={reset}
              disabled={secondsLeft === totalSeconds && !running}
            >
              {t("focus.reset")}
            </Button>
            <Button
              icon={running ? <Pause size={16} /> : <Play size={16} />}
              onClick={running ? pause : start}
              className="min-w-[120px]"
            >
              {running ? t("focus.pause") : secondsLeft < totalSeconds ? t("focus.resume") : t("focus.start")}
            </Button>
            <Button variant="outline" icon={<SkipForward size={15} />} onClick={() => void skip()}>
              {t("focus.skip")}
            </Button>
          </div>

          <p className="mt-4 text-xs text-muted">
            {t("focus.currentSession")} · {Math.round(totalSeconds / 60)} {t("common.minutes")}
          </p>
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <p className="mb-4 flex items-center gap-2 text-sm font-medium">
              <Flame size={16} className="text-accent" /> {t("focus.focusMinutesToday")}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.05] p-4">
                <p className="text-2xl font-semibold">{todayMinutes}</p>
                <p className="mt-1 text-[11px] text-muted">{t("common.minutes")}</p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.05] p-4">
                <p className="text-2xl font-semibold">{todaySessions.length}</p>
                <p className="mt-1 text-[11px] text-muted">{t("focus.sessionsToday")}</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                <span>{t("settings.dailyGoal")}</span>
                <span>
                  {todayMinutes}/{settings.dailyGoalMinutes} min
                </span>
              </div>
              <ProgressBar value={goalPct} />
            </div>
          </div>

          <div className="card p-5">
            <p className="mb-4 flex items-center gap-2 text-sm font-medium">
              <Settings2 size={16} className="text-accent" /> {t("focus.settings")}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">{t("focus.workDuration")}</label>
                <input
                  type="number"
                  min={1}
                  value={settings.focusWorkMinutes}
                  onChange={(e) => void updateDuration("focusWorkMinutes", e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label className="label">{t("focus.shortBreakDuration")}</label>
                <input
                  type="number"
                  min={1}
                  value={settings.focusShortBreakMinutes}
                  onChange={(e) => void updateDuration("focusShortBreakMinutes", e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label className="label">{t("focus.longBreakDuration")}</label>
                <input
                  type="number"
                  min={1}
                  value={settings.focusLongBreakMinutes}
                  onChange={(e) => void updateDuration("focusLongBreakMinutes", e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label className="label">{t("focus.longBreakEvery")}</label>
                <input
                  type="number"
                  min={1}
                  value={settings.focusLongBreakEvery}
                  onChange={(e) => void updateDuration("focusLongBreakEvery", e.target.value)}
                  className="input"
                />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/[0.085] pt-3">
              <span className="text-xs">{t("focus.autoStart")}</span>
              <Toggle
                checked={settings.focusAutoStart}
                onChange={(focusAutoStart) => void updateSettings({ focusAutoStart })}
                label={t("focus.autoStart")}
              />
            </div>
            <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <Timer size={13} className="mt-0.5 shrink-0" />
              {t("focus.subtitle")}
            </p>
          </div>

          <div className="card p-5">
            <p className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Headphones size={16} className="text-accent" /> {t("focus.ambient")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {AMBIENT_SOUNDS.map((sound) => (
                <button
                  key={sound.id}
                  type="button"
                  onClick={() => setAmbient(sound.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    ambient === sound.id
                      ? "border-accent/60 bg-accent/15 text-accent"
                      : "border-white/[0.1] bg-white/[0.04] text-muted hover:bg-white/[0.08] hover:text-content"
                  }`}
                >
                  {t(sound.labelKey as TKey)}
                </button>
              ))}
            </div>
            {ambient !== "off" && (
              <div className="mt-4 flex items-center gap-3">
                <Volume2 size={14} className="shrink-0 text-muted" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => setVolume(Number(e.target.value) / 100)}
                  className="w-full accent-[rgb(var(--c-accent))]"
                  aria-label={t("focus.volume")}
                />
                <span className="w-9 shrink-0 text-right text-[11px] text-muted">
                  {Math.round(volume * 100)}%
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
