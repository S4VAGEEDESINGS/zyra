import { useEffect, useMemo, useState } from "react";
import {
  Settings2,
  Plus,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Circle,
  Sun,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  CloudSun,
  Target,
  Timer,
  TrendingUp,
  StickyNote,
  Trophy,
  Flame,
  FolderKanban,
  Play,
  Check,
  Lock,
  type LucideIcon,
} from "lucide-react";
import { useT, type TKey } from "../lib/i18n";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { useAuthStore } from "../stores/authStore";
import { useStatsStore } from "../stores/statsStore";
import { useTaskStore, createTask, toggleTaskDone } from "../stores/taskStore";
import { useNoteStore, createQuickNote, QUICK_NOTE_COLORS } from "../stores/noteStore";
import { useGoalStore, goalIsComplete } from "../stores/goalStore";
import { useFocusStore } from "../stores/focusStore";
import { useCalendarStore } from "../stores/calendarStore";
import { useAchievementStore, ACHIEVEMENTS } from "../stores/achievementStore";
import {
  formatDayLabel,
  intlLocale,
  monthMatrix,
  todayISO,
  toISODate,
} from "../lib/date";
import { Button, IconButton, Modal, ProgressBar, Toggle } from "../components/ui";
import type { WidgetConfig } from "../types";

function spanClass(size: WidgetConfig["size"]): string {
  if (size === "large") return "col-span-1 md:col-span-2";
  return "col-span-1";
}

const WIDGET_LABELS: Record<string, TKey> = {
  greeting: "dashboard.widgetGreeting",
  focus: "dashboard.widgetFocus",
  stats: "dashboard.widgetStats",
  tasks: "dashboard.widgetTasks",
  calendar: "dashboard.widgetCalendar",
  weather: "dashboard.widgetWeather",
  notes: "dashboard.widgetRecentNotes",
  capture: "dashboard.widgetQuickCapture",
  goals: "dashboard.widgetGoals",
  achievements: "dashboard.widgetAchievements",
};

const ACHIEVEMENT_ICONS: Record<string, LucideIcon> = {
  check: CheckCircle2,
  note: StickyNote,
  timer: Timer,
  folder: FolderKanban,
  target: Target,
  flame: Flame,
};

export function Dashboard() {
  const t = useT();
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.update);
  const [widgetModal, setWidgetModal] = useState(false);

  const visible = useMemo(
    () => settings.widgets.filter((w) => w.visible),
    [settings.widgets],
  );

  return (
    <div className="animate-fade-in space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title truncate">{t("nav.dashboard")}</h1>
          <p className="mt-1.5 text-sm text-muted">{t("dashboard.greetingSubtitle")}</p>
        </div>
        <Button
          variant="outline"
          icon={<Settings2 size={15} />}
          onClick={() => setWidgetModal(true)}
        >
          {t("dashboard.widgets")}
        </Button>
      </div>

      <div className="grid auto-rows-min grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {visible.map((widget) => (
          <div key={widget.id} className={spanClass(widget.size)}>
            <WidgetRenderer type={widget.type} />
          </div>
        ))}
      </div>

      <WidgetSettingsModal
        open={widgetModal}
        onClose={() => setWidgetModal(false)}
        widgets={settings.widgets}
        onChange={(widgets) => void updateSettings({ widgets })}
      />
    </div>
  );
}

function WidgetRenderer({ type }: { type: string }) {
  switch (type) {
    case "greeting":
      return <GreetingWidget />;
    case "focus":
      return <FocusRingWidget />;
    case "stats":
      return <StatsWidget />;
    case "tasks":
      return <TasksTodayWidget />;
    case "calendar":
      return <CalendarWidget />;
    case "weather":
      return <WeatherWidget />;
    case "notes":
      return <RecentNotesWidget />;
    case "capture":
      return <QuickCaptureWidget />;
    case "goals":
      return <GoalsWidget />;
    case "achievements":
      return <AchievementsWidget />;
    default:
      return null;
  }
}

/* --------------------------------- Greeting -------------------------------- */

function GreetingWidget() {
  const t = useT();
  const settings = useSettingsStore((s) => s.settings);
  const session = useAuthStore((s) => s.session);
  const setView = useUiStore((s) => s.setView);
  const setQuickCapture = useUiStore((s) => s.setQuickCapture);
  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12
      ? t("dashboard.greetingMorning")
      : hour < 19
        ? t("dashboard.greetingAfternoon")
        : t("dashboard.greetingEvening");
  const name = session?.username || settings.username;
  const dateLabel = now.toLocaleDateString(intlLocale(settings.language), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="card card-hover relative h-full overflow-hidden p-5">
      <div
        className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-30 blur-3xl"
        style={{ backgroundColor: "rgb(var(--bg-glow))" }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: "rgb(var(--bg-glow-2))" }}
      />
      <div className="pointer-events-none absolute right-4 top-4 hidden items-center gap-1.5 md:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_rgb(var(--c-accent))]" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted/60">
          ZYRA
        </span>
      </div>

      <div className="relative">
        <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
          <span className="h-px w-4 bg-accent/70" />
          {dateLabel}
        </p>
        <h2 className="text-gradient mt-2.5 text-3xl font-semibold leading-tight tracking-tight">
          {greeting}, <span className="text-accent">{name}</span>
        </h2>
        <p className="mt-2 max-w-md text-sm text-muted">{t("dashboard.greetingSubtitle")}</p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setQuickCapture("task")}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.07] px-3 py-1.5 text-xs font-medium text-content transition hover:border-accent/40 hover:bg-white/[0.11]"
          >
            <Plus size={13} className="text-accent" /> {t("dashboard.quickNewTask")}
          </button>
          <button
            type="button"
            onClick={() => setQuickCapture("note")}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.07] px-3 py-1.5 text-xs font-medium text-content transition hover:border-accent/40 hover:bg-white/[0.11]"
          >
            <StickyNote size={13} className="text-amber-300" /> {t("dashboard.quickNewNote")}
          </button>
          <button
            type="button"
            onClick={() => setView("focus")}
            className="flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/[0.14] px-3 py-1.5 text-xs font-medium text-accent transition hover:bg-accent/20"
          >
            <Play size={13} /> {t("dashboard.quickFocus")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- Focus ---------------------------------- */

function FocusRingWidget() {
  const t = useT();
  const settings = useSettingsStore((s) => s.settings);
  const sessions = useFocusStore((s) => s.sessions);
  const setView = useUiStore((s) => s.setView);
  const today = todayISO();
  const todaySessions = sessions.filter(
    (s) => s.mode === "work" && s.completedAt.slice(0, 10) === today,
  );
  const minutes = todaySessions.reduce((sum, s) => sum + s.minutes, 0);
  const goal = Math.max(1, settings.dailyGoalMinutes);
  const pct = Math.min(1, minutes / goal);

  const size = 118;
  const radius = 48;
  const circumference = 2 * Math.PI * radius;

  return (
    <button
      type="button"
      onClick={() => setView("focus")}
      className="card card-hover flex h-full w-full flex-col items-center justify-center p-4 text-center"
    >
      <div className="relative flex items-center justify-center">
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgb(255 255 255 / 0.09)"
            strokeWidth={9}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgb(var(--c-accent))"
            strokeWidth={9}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - pct)}
            style={{
              transition: "stroke-dashoffset 0.6s ease",
              filter: "drop-shadow(0 0 6px rgb(var(--c-accent) / 0.55))",
            }}
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-xl font-semibold leading-none tabular-nums">{minutes}</span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-wider text-muted">
            / {goal} min
          </span>
        </div>
      </div>
      <p className="mt-3 text-xs font-medium">{t("dashboard.focusTodayLabel")}</p>
      <p className="mt-0.5 text-[10px] text-muted">
        {todaySessions.length} {t("dashboard.sessionsToday")}
      </p>
    </button>
  );
}

/* ---------------------------------- Stats ---------------------------------- */

function StatsWidget() {
  const t = useT();
  const stats = useStatsStore((s) => s.stats);
  const tasks = useTaskStore((s) => s.items);
  const notes = useNoteStore((s) => s.items);
  const goals = useGoalStore((s) => s.items);
  const sessions = useFocusStore((s) => s.sessions);
  const today = todayISO();
  const focusToday = sessions
    .filter((s) => s.mode === "work" && s.completedAt.slice(0, 10) === today)
    .reduce((sum, s) => sum + s.minutes, 0);
  const completedTasks =
    stats.tasksCompleted + tasks.filter((x) => x.status === "done" && !x.completedAt).length;
  const activeGoals = goals.filter((g) => !goalIsComplete(g)).length;

  const items: { label: string; value: string | number; icon: LucideIcon; color: string }[] = [
    { label: t("dashboard.statTasks"), value: completedTasks, icon: CheckCircle2, color: "#34d399" },
    { label: t("dashboard.focusTodayLabel"), value: `${focusToday}m`, icon: Timer, color: "#a78bfa" },
    { label: t("dashboard.statNotes"), value: notes.length, icon: StickyNote, color: "#fbbf24" },
    { label: t("dashboard.statGoals"), value: activeGoals, icon: Target, color: "#38bdf8" },
    { label: t("dashboard.statDays"), value: stats.daysUsed, icon: TrendingUp, color: "#fb7185" },
  ];

  return (
    <div className="card h-full p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium">{t("dashboard.widgetStats")}</p>
        <span className="chip">{t("statistics.subtitle").split(" ").slice(0, 2).join(" ")}</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5 xl:grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="group rounded-[14px] border border-white/[0.07] bg-white/[0.04] p-3 transition hover:-translate-y-0.5 hover:border-white/[0.15] hover:bg-white/[0.065]"
            >
              <span
                className="mb-2 flex h-7 w-7 items-center justify-center rounded-[9px]"
                style={{ backgroundColor: `${item.color}1f`, color: item.color }}
              >
                <Icon size={15} />
              </span>
              <p className="text-lg font-semibold leading-none">{item.value}</p>
              <p className="mt-1 truncate text-[10px] text-muted">{item.label}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------- Tasks ---------------------------------- */

function TasksTodayWidget() {
  const t = useT();
  const tasks = useTaskStore((s) => s.items);
  const today = todayISO();
  const due = useMemo(
    () =>
      tasks
        .filter((task) => task.status !== "done" && task.dueDate && task.dueDate <= today)
        .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
        .slice(0, 6),
    [tasks, today],
  );
  const totalToday = tasks.filter((task) => task.dueDate && task.dueDate <= today).length;
  const overdueCount = due.filter((x) => (x.dueDate ?? "") < today).length;
  const doneToday = tasks.filter(
    (task) => task.status === "done" && task.dueDate && task.dueDate <= today,
  ).length;
  const progress = totalToday > 0 ? doneToday / totalToday : 0;

  return (
    <div className="card h-full p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium">{t("dashboard.tasksToday")}</p>
        {overdueCount > 0 ? (
          <span className="rounded-full border border-red-400/25 bg-red-500/[0.12] px-2 py-0.5 text-[10px] font-medium text-red-400">
            {overdueCount} {t("dashboard.overdue")}
          </span>
        ) : (
          <span className="chip">{t("dashboard.taskProgress", { done: doneToday, total: totalToday })}</span>
        )}
      </div>
      <ProgressBar value={progress} className="mb-3" />
      {due.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-[13px] border border-white/[0.08] bg-white/[0.04] text-emerald-400">
            <CheckCircle2 size={18} />
          </div>
          <p className="text-xs text-muted">{t("dashboard.noTasksToday")}</p>
        </div>
      ) : (
        <div className="space-y-0.5">
          {due.map((task) => (
            <div
              key={task.id}
              className="group flex items-center gap-2.5 rounded-[11px] px-2 py-1.5 transition hover:bg-white/[0.055]"
            >
              <button
                type="button"
                onClick={() => void toggleTaskDone(task)}
                className="text-muted/70 transition hover:text-accent"
                aria-label={t("tasks.markDone")}
              >
                <Circle size={16} />
              </button>
              <span className="min-w-0 flex-1 truncate text-[13px]">{task.title}</span>
              {task.dueDate && task.dueDate < today && (
                <span className="rounded-full bg-red-500/[0.12] px-1.5 py-0.5 text-[9px] font-medium text-red-400">
                  {t("dashboard.overdue")}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* --------------------------------- Weather --------------------------------- */

function WeatherWidget() {
  const t = useT();
  const city = useSettingsStore((s) => s.settings.weatherCity);
  const setView = useUiStore((s) => s.setView);
  const [state, setState] = useState<{
    loading: boolean;
    error: string | null;
    temp: number | null;
    code: number | null;
  }>({ loading: false, error: null, temp: null, code: null });

  useEffect(() => {
    if (!city.trim()) return;
    let cancelled = false;
    const load = async () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setState({ loading: false, error: "offline", temp: null, code: null });
        return;
      }
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
        );
        const geo = (await geoRes.json()) as {
          results?: { latitude: number; longitude: number; name: string }[];
        };
        const place = geo.results?.[0];
        if (!place) throw new Error("not found");
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&timezone=auto`,
        );
        const data = (await res.json()) as {
          current?: { temperature_2m: number; weather_code: number };
        };
        if (!data.current) throw new Error("no data");
        if (cancelled) return;
        setState({
          loading: false,
          error: null,
          temp: Math.round(data.current.temperature_2m),
          code: data.current.weather_code,
        });
      } catch {
        if (!cancelled) setState({ loading: false, error: "failed", temp: null, code: null });
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [city]);

  const code = state.code ?? 0;
  const Icon =
    code === 0
      ? Sun
      : code <= 2
        ? CloudSun
        : code <= 48
          ? CloudFog
          : code <= 67
            ? CloudRain
            : code <= 77
              ? CloudSnow
              : code <= 82
                ? CloudRain
                : code >= 95
                  ? CloudLightning
                  : Cloud;

  return (
    <div className="card relative h-full overflow-hidden p-4">
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: "#38bdf8" }}
      />
      <div className="relative mb-3 flex items-center justify-between">
        <p className="text-sm font-medium">{t("dashboard.weather")}</p>
        <span className="chip">{city || "—"}</span>
      </div>
      {!city.trim() ? (
        <div className="relative py-2">
          <p className="text-xs leading-relaxed text-muted">{t("dashboard.weatherUnavailable")}</p>
          <button
            type="button"
            onClick={() => setView("settings")}
            className="mt-3 text-xs font-medium text-accent hover:underline"
          >
            {t("nav.settings")}
          </button>
        </div>
      ) : state.loading ? (
        <p className="relative py-4 text-xs text-muted">{t("common.loading")}</p>
      ) : state.error === "offline" ? (
        <p className="relative py-4 text-xs text-muted">{t("dashboard.weatherOffline")}</p>
      ) : state.temp === null ? (
        <p className="relative py-4 text-xs text-muted">{t("common.error")}</p>
      ) : (
        <div className="relative flex items-center gap-4 py-1">
          <span className="flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/[0.1] bg-sky-400/10 text-sky-300 shadow-[inset_0_1px_0_rgb(255_255_255/0.1)]">
            <Icon size={30} />
          </span>
          <div>
            <p className="text-3xl font-semibold leading-none tracking-tight">{state.temp}°C</p>
            <p className="mt-1.5 text-xs capitalize text-muted">{city}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------- Notes ---------------------------------- */

const NOTE_DOTS = ["#fb7185", "#fbbf24", "#34d399", "#38bdf8", "#a78bfa", "#fb923c"];

function RecentNotesWidget() {
  const t = useT();
  const notes = useNoteStore((s) => s.items);
  const setView = useUiStore((s) => s.setView);
  const lang = useSettingsStore((s) => s.settings.language);
  const recent = useMemo(
    () => [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [notes],
  );

  return (
    <div className="card h-full p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium">{t("dashboard.recentNotes")}</p>
        <button
          type="button"
          onClick={() => setView("notes")}
          className="text-xs font-medium text-accent hover:underline"
        >
          {t("nav.notes")}
        </button>
      </div>
      {recent.length === 0 ? (
        <p className="py-8 text-center text-xs text-muted">{t("dashboard.noNotesYet")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
          {recent.map((note, idx) => (
            <button
              key={note.id}
              type="button"
              onClick={() => setView("notes")}
              className="flex items-center gap-2.5 rounded-[11px] px-2.5 py-2 text-left transition hover:bg-white/[0.055]"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: NOTE_DOTS[idx % NOTE_DOTS.length],
                  boxShadow: `0 0 8px ${NOTE_DOTS[idx % NOTE_DOTS.length]}88`,
                }}
              />
              <span className="min-w-0 flex-1 truncate text-sm">
                {note.title || t("notes.untitled")}
              </span>
              <span className="shrink-0 text-[10px] text-muted/80">
                {formatDayLabel(note.updatedAt.slice(0, 10), lang)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ----------------------------- Quick capture ------------------------------ */

function QuickCaptureWidget() {
  const t = useT();
  const toast = useUiStore((s) => s.toast);
  const [mode, setMode] = useState<"task" | "note">("task");
  const [value, setValue] = useState("");
  const submit = async () => {
    const text = value.trim();
    if (!text) return;
    if (mode === "task") {
      await createTask({ title: text, dueDate: todayISO(), priority: "medium" });
    } else {
      const color = QUICK_NOTE_COLORS[Math.floor(Math.random() * QUICK_NOTE_COLORS.length)];
      await createQuickNote(text, color);
    }
    setValue("");
    toast(t("toast.saved"), "success");
  };

  return (
    <div className="card relative h-full overflow-hidden p-4">
      <div
        className="pointer-events-none absolute -left-16 -bottom-20 h-44 w-44 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: "rgb(var(--c-accent))" }}
      />
      <div className="relative mb-3 flex items-center justify-between">
        <p className="text-sm font-medium">{t("dashboard.quickCapture")}</p>
        <div className="segmented">
          <button
            type="button"
            onClick={() => setMode("task")}
            className={`segmented-item px-2 py-1 ${mode === "task" ? "active active-accent" : ""}`}
          >
            {t("dashboard.addTask")}
          </button>
          <button
            type="button"
            onClick={() => setMode("note")}
            className={`segmented-item px-2 py-1 ${mode === "note" ? "active active-accent" : ""}`}
          >
            {t("dashboard.addNote")}
          </button>
        </div>
      </div>
      <div className="relative flex items-center gap-2 rounded-[14px] border border-white/[0.09] bg-white/[0.045] p-1.5 pl-3.5 transition focus-within:border-accent/55 focus-within:bg-white/[0.06] focus-within:shadow-[0_0_0_3px_rgb(var(--c-accent)/0.14)]">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${
            mode === "task" ? "bg-accent/15 text-accent" : "bg-amber-400/15 text-amber-300"
          }`}
        >
          {mode === "task" ? <CheckCircle2 size={16} /> : <StickyNote size={16} />}
        </span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void submit();
          }}
          placeholder={
            mode === "task"
              ? t("dashboard.quickCapturePlaceholder")
              : t("dashboard.quickCaptureNotePlaceholder")
          }
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted/55"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={!value.trim()}
          className="btn-primary h-8 w-8 shrink-0 !rounded-[10px] !px-0 disabled:opacity-40"
          aria-label={t("common.add")}
        >
          <Plus size={16} />
        </button>
      </div>
      <p className="relative mt-2 text-[10px] text-muted/70">{t("quick.hint")}</p>
    </div>
  );
}

/* ---------------------------------- Goals ---------------------------------- */

function GoalsWidget() {
  const t = useT();
  const goals = useGoalStore((s) => s.items);
  const setView = useUiStore((s) => s.setView);
  const active = goals.filter((g) => !goalIsComplete(g)).slice(0, 3);
  const done = goals.filter((g) => goalIsComplete(g)).length;

  return (
    <div className="card h-full p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium">{t("dashboard.goals")}</p>
        <button
          type="button"
          onClick={() => setView("goals")}
          className="text-xs font-medium text-accent hover:underline"
        >
          {t("nav.goals")}
        </button>
      </div>
      {active.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">{t("dashboard.noGoals")}</p>
      ) : (
        <div className="space-y-3">
          {active.map((goal) => {
            const pct = goal.target > 0 ? goal.current / goal.target : 0;
            return (
              <div key={goal.id}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex min-w-0 items-center gap-2">
                    <Target size={13} style={{ color: goal.color }} className="shrink-0" />
                    <span className="truncate">{goal.title}</span>
                  </span>
                  <span className="ml-2 shrink-0 tabular-nums text-muted">
                    {goal.current}/{goal.target} {goal.unit}
                  </span>
                </div>
                <ProgressBar value={pct} color={goal.color} />
              </div>
            );
          })}
        </div>
      )}
      {done > 0 && (
        <p className="mt-3 flex items-center gap-1.5 text-[10px] text-emerald-400/90">
          <Check size={11} /> {t("goals.completedSection")}: {done}
        </p>
      )}
    </div>
  );
}

/* --------------------------------- Calendar -------------------------------- */

function CalendarWidget() {
  const t = useT();
  const events = useCalendarStore((s) => s.items);
  const setView = useUiStore((s) => s.setView);
  const lang = useSettingsStore((s) => s.settings.language);
  const now = new Date();
  const today = todayISO();
  const days = monthMatrix(now.getFullYear(), now.getMonth());
  const dayNames = t("calendar.weekdays").split(",");
  const eventsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of events) map.set(e.date, (map.get(e.date) ?? 0) + 1);
    return map;
  }, [events]);
  const upcoming = [...events]
    .filter((e) => e.date >= today)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    .slice(0, 3);

  return (
    <div className="card h-full p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium capitalize">
          {now.toLocaleDateString(intlLocale(lang), { month: "long", year: "numeric" })}
        </p>
        <button
          type="button"
          onClick={() => setView("calendar")}
          className="text-xs font-medium text-accent hover:underline"
        >
          {t("nav.calendar")}
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {dayNames.map((d) => (
          <span key={d} className="py-1 text-[10px] text-muted/80">
            {d.slice(0, 2)}
          </span>
        ))}
        {days.map((day) => {
          const iso = toISODate(day);
          const inMonth = day.getMonth() === now.getMonth();
          const isToday = iso === today;
          const count = eventsByDay.get(iso) ?? 0;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setView("calendar")}
              className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[11px] transition hover:bg-white/[0.08] ${
                isToday
                  ? "bg-accent font-semibold accent-fg shadow-[0_4px_12px_-4px_rgb(var(--c-accent))]"
                  : inMonth
                    ? "text-content"
                    : "text-muted/35"
              }`}
            >
              {day.getDate()}
              {count > 0 && !isToday && (
                <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-accent" />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 border-t border-white/[0.08] pt-2.5">
        {upcoming.length === 0 ? (
          <p className="py-1 text-center text-[11px] text-muted">{t("dashboard.noEventsToday")}</p>
        ) : (
          <div className="space-y-1">
            {upcoming.map((event) => (
              <div key={event.id} className="flex items-center gap-2 text-xs">
                <span
                  className="h-4 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: event.color }}
                />
                <span className="min-w-0 flex-1 truncate">{event.title}</span>
                <span className="shrink-0 text-[10px] text-muted">
                  {formatDayLabel(event.date, lang)} · {event.startTime}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------- Achievements ------------------------------ */

function AchievementsWidget() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const unlocked = useAchievementStore((s) => s.items);
  const unlockedIds = new Set(unlocked.map((a) => a.id));
  const count = ACHIEVEMENTS.filter((a) => unlockedIds.has(a.id)).length;

  return (
    <div className="card relative h-full overflow-hidden p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Trophy size={15} className="text-amber-300" /> {t("dashboard.widgetAchievements")}
        </p>
        <span className="chip">
          {count}/{ACHIEVEMENTS.length}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {ACHIEVEMENTS.map((def) => {
          const isUnlocked = unlockedIds.has(def.id);
          const Icon = ACHIEVEMENT_ICONS[def.icon] ?? Trophy;
          const title = lang === "es" ? def.titleEs : def.titleEn;
          const desc = lang === "es" ? def.descEs : def.descEn;
          return (
            <div
              key={def.id}
              title={`${title} — ${desc}`}
              className={`flex flex-col items-center gap-1.5 rounded-[13px] border p-2.5 text-center transition ${
                isUnlocked
                  ? "border-amber-300/25 bg-amber-300/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
                  : "border-white/[0.06] bg-white/[0.025]"
              }`}
            >
              <span
                className={`relative flex h-8 w-8 items-center justify-center rounded-full ${
                  isUnlocked ? "text-amber-300" : "text-muted/40"
                }`}
                style={
                  isUnlocked
                    ? {
                        background: "radial-gradient(circle at 30% 25%, rgb(251 191 36 / 0.35), rgb(251 191 36 / 0.08))",
                        boxShadow: "0 0 16px -4px rgb(251 191 36 / 0.6)",
                      }
                    : { backgroundColor: "rgb(255 255 255 / 0.04)" }
                }
              >
                {isUnlocked ? <Icon size={15} /> : <Lock size={12} />}
              </span>
              <span
                className={`w-full truncate text-[9px] font-medium ${
                  isUnlocked ? "text-content/90" : "text-muted/40"
                }`}
              >
                {title}
              </span>
            </div>
          );
        })}
      </div>
      {count === 0 && (
        <p className="mt-3 text-center text-[10px] leading-relaxed text-muted/70">
          {t("dashboard.achievementsEmpty")}
        </p>
      )}
    </div>
  );
}

/* --------------------------- Widget settings modal ------------------------- */

function WidgetSettingsModal({
  open,
  onClose,
  widgets,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  widgets: WidgetConfig[];
  onChange: (widgets: WidgetConfig[]) => void;
}) {
  const t = useT();
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const patch = (id: string, changes: Partial<WidgetConfig>) => {
    onChange(widgets.map((w) => (w.id === id ? { ...w, ...changes } : w)));
  };
  return (
    <Modal open={open} onClose={onClose} title={t("dashboard.widgets")}>
      <div className="space-y-2">
        {widgets.map((widget, index) => (
          <div
            key={widget.id}
            className="flex items-center gap-3 rounded-[14px] border border-white/[0.07] bg-white/[0.035] p-3"
          >
            <Toggle
              checked={widget.visible}
              onChange={(visible) => patch(widget.id, { visible })}
              label={t("dashboard.widgetVisible")}
            />
            <span className="flex-1 truncate text-sm">
              {t(WIDGET_LABELS[widget.type] ?? "dashboard.widgets")}
            </span>
            <div className="segmented">
              {(["small", "medium", "large"] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => patch(widget.id, { size })}
                  className={`segmented-item px-1.5 py-0.5 text-[11px] ${
                    widget.size === size ? "active active-accent" : ""
                  }`}
                >
                  {t(
                    size === "small"
                      ? "dashboard.sizeSmall"
                      : size === "medium"
                        ? "dashboard.sizeMedium"
                        : "dashboard.sizeLarge",
                  )}
                </button>
              ))}
            </div>
            <IconButton
              label={t("dashboard.moveUp")}
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              <ArrowUp size={15} />
            </IconButton>
            <IconButton
              label={t("dashboard.moveDown")}
              disabled={index === widgets.length - 1}
              onClick={() => move(index, 1)}
            >
              <ArrowDown size={15} />
            </IconButton>
          </div>
        ))}
      </div>
    </Modal>
  );
}
