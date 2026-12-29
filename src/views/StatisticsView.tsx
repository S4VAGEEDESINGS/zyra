import { useMemo } from "react";
import {
  CheckCircle2,
  StickyNote,
  Timer,
  TrendingUp,
  FolderKanban,
  Target,
  Flame,
  Download,
  Trophy,
  Lock,
  Clock,
  CalendarClock,
  ListTodo,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useT } from "../lib/i18n";
import { format, subDays } from "date-fns";
import { toISODate } from "../lib/date";
import { useStatsStore } from "../stores/statsStore";
import { useTaskStore } from "../stores/taskStore";
import { useNoteStore } from "../stores/noteStore";
import { useFocusStore } from "../stores/focusStore";
import { useProjectStore } from "../stores/projectStore";
import { useGoalStore } from "../stores/goalStore";
import { useAchievementStore, ACHIEVEMENTS } from "../stores/achievementStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { Button, PageHeader } from "../components/ui";
import type { StatsData } from "../types";

function BarChart({ data, color }: { data: { label: string; value: number }[]; color: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-44 items-end gap-2">
      {data.map((d, i) => {
        const pct = (d.value / max) * 100;
        return (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="text-[10px] font-medium text-muted">{d.value > 0 ? d.value : ""}</span>
            <div className="flex h-32 w-full items-end justify-center">
              <div
                className="w-full max-w-[34px] rounded-t-md transition-all"
                style={{
                  height: `${Math.max(3, pct)}%`,
                  backgroundColor: d.value > 0 ? color : "rgb(255 255 255 / 0.12)",
                  boxShadow: d.value > 0 ? `0 0 14px -4px ${color}` : undefined,
                }}
              />
            </div>
            <span className="truncate text-[10px] text-muted">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function buildActivity(
  stats: StatsData,
  tasks: { status: string; completedAt: string | null }[],
  sessions: { mode: string; minutes: number; completedAt: string }[],
) {
  const map: Record<string, { tasks: number; minutes: number }> = {};
  for (const [day, val] of Object.entries(stats.activityByDay ?? {})) {
    map[day] = { tasks: val.tasks ?? 0, minutes: val.minutes ?? 0 };
  }
  for (const task of tasks) {
    if (task.status === "done" && task.completedAt) {
      const day = task.completedAt.slice(0, 10);
      map[day] = map[day] ?? { tasks: 0, minutes: 0 };
      map[day].tasks = Math.max(map[day].tasks, 1);
    }
  }
  for (const s of sessions) {
    if (s.mode === "work") {
      const day = s.completedAt.slice(0, 10);
      map[day] = map[day] ?? { tasks: 0, minutes: 0 };
      map[day].minutes += s.minutes;
    }
  }
  return map;
}

const ACH_ICONS: Record<string, LucideIcon> = {
  check: CheckCircle2,
  note: StickyNote,
  timer: Timer,
  folder: FolderKanban,
  target: Target,
  flame: Flame,
};

function computeStreak(activity: Record<string, { tasks: number; minutes: number }>) {
  const has = (date: Date) => {
    const v = activity[toISODate(date)];
    return !!v && (v.tasks > 0 || v.minutes > 0);
  };
  const today = new Date();
  let current = 0;
  let cursor = has(today) ? today : subDays(today, 1);
  while (has(cursor)) {
    current += 1;
    cursor = subDays(cursor, 1);
  }
  // best streak across recorded days
  const days = Object.keys(activity)
    .filter((d) => {
      const v = activity[d];
      return v && (v.tasks > 0 || v.minutes > 0);
    })
    .sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const day of days) {
    const d = new Date(`${day}T00:00:00`);
    if (prev && Math.round((d.getTime() - prev.getTime()) / 86400000) === 1) run += 1;
    else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current) };
}

export function StatisticsView() {
  const t = useT();
  const stats = useStatsStore((s) => s.stats);
  const tasks = useTaskStore((s) => s.items);
  const notes = useNoteStore((s) => s.items);
  const sessions = useFocusStore((s) => s.sessions);
  const projects = useProjectStore((s) => s.items);
  const goals = useGoalStore((s) => s.items);
  const unlocked = useAchievementStore((s) => s.items);
  const lang = useSettingsStore((s) => s.settings.language);
  const toast = useUiStore((s) => s.toast);

  const activity = useMemo(
    () => buildActivity(stats, tasks, sessions),
    [stats, tasks, sessions],
  );

  const dayKeys = useMemo(() => {
    const days: Date[] = [];
    for (let i = 6; i >= 0; i--) days.push(subDays(new Date(), i));
    return days;
  }, []);

  const labels = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
  const taskChart = dayKeys.map((d) => {
    const iso = toISODate(d);
    const value = tasks.filter(
      (task) => task.status === "done" && task.completedAt?.slice(0, 10) === iso,
    ).length;
    return { label: t(`weekday.${labels[d.getDay()]}`), value };
  });

  const focusChart = dayKeys.map((d) => {
    const iso = toISODate(d);
    const value = sessions
      .filter((s) => s.mode === "work" && s.completedAt.slice(0, 10) === iso)
      .reduce((sum, s) => sum + s.minutes, 0);
    return { label: t(`weekday.${labels[d.getDay()]}`), value };
  });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((x) => x.status === "done").length;
  const pendingTasks = totalTasks - completedTasks;
  const rate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const { current: currentStreak, best: bestStreak } = useMemo(
    () => computeStreak(activity),
    [activity],
  );

  /* Heatmap: last ~90 days aligned to weeks (Monday start) */
  const heatmap = useMemo(() => {
    const end = new Date();
    const start = subDays(end, 89);
    const startDow = (start.getDay() + 6) % 7; // 0 = Monday
    const gridStart = subDays(start, startDow);
    const weeks: { date: Date; iso: string; level: number; tasks: number; minutes: number }[][] = [];
    let cursor = gridStart;
    while (cursor <= end) {
      const week: (typeof weeks)[number] = [];
      for (let i = 0; i < 7; i++) {
        const iso = toISODate(cursor);
        const v = activity[iso] ?? { tasks: 0, minutes: 0 };
        const score = v.tasks + (v.minutes > 0 ? 1 : 0);
        const level = score >= 7 ? 4 : score >= 5 ? 3 : score >= 3 ? 2 : score >= 1 ? 1 : 0;
        week.push({ date: new Date(cursor), iso, level, tasks: v.tasks, minutes: v.minutes });
        cursor = new Date(cursor.getTime() + 86400000);
      }
      weeks.push(week);
    }
    return weeks;
  }, [activity]);

  /* XP + level */
  const xp =
    stats.tasksCompleted * 25 +
    stats.focusMinutes * 2 +
    stats.notesCreated * 10 +
    stats.projectsCreated * 20 +
    stats.goalsCompleted * 30 +
    stats.daysUsed * 5;
  const levelSize = 200;
  const level = Math.floor(xp / levelSize) + 1;
  const xpInLevel = xp % levelSize;

  /* Insights */
  const insights = useMemo(() => {
    const out: string[] = [];
    const weekdayTotals = new Array(7).fill(0) as number[];
    for (const [day, val] of Object.entries(activity)) {
      const d = new Date(`${day}T00:00:00`);
      weekdayTotals[d.getDay()] += val.tasks;
    }
    const peakIdx = weekdayTotals.indexOf(Math.max(...weekdayTotals));
    if (weekdayTotals[peakIdx] > 0) {
      out.push(t("statistics.peakDay", { day: t(`weekday.${labels[peakIdx]}`) }));
    }
    const thisWeekTasks = dayKeys.reduce(
      (sum, d) =>
        sum +
        tasks.filter(
          (task) =>
            task.status === "done" && task.completedAt?.slice(0, 10) === toISODate(d),
        ).length,
      0,
    );
    const prevWeekTasks = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 7 + i))
      .map(
        (d) =>
          tasks.filter(
            (task) =>
              task.status === "done" && task.completedAt?.slice(0, 10) === toISODate(d),
          ).length,
      )
      .reduce((a, b) => a + b, 0);
    if (prevWeekTasks > 0 || thisWeekTasks > 0) {
      const diff =
        prevWeekTasks === 0
          ? 100
          : Math.round(((thisWeekTasks - prevWeekTasks) / prevWeekTasks) * 100);
      const sign = diff > 0 ? "+" : "";
      out.push(
        `${t("statistics.thisWeek")}: ${thisWeekTasks} · ${t("statistics.lastWeek")}: ${prevWeekTasks} · ${t("statistics.weeklyCompare", { sign, pct: Math.abs(diff) })}`,
      );
    }
    if (currentStreak >= 2) {
      out.push(`${t("statistics.streak")}: ${currentStreak} ${t("common.days")}`);
    }
    if (stats.focusMinutes > 0) {
      out.push(
        `${t("statistics.focusMinutes")}: ${stats.focusMinutes} · ${Math.round(stats.focusMinutes / Math.max(1, stats.daysUsed))} / ${t("common.days")}`,
      );
    }
    return out.slice(0, 5);
  }, [activity, dayKeys, tasks, currentStreak, stats, t]);

  const exportReport = () => {
    const lines = [
      `ZYRA — ${t("statistics.title")}`,
      format(new Date(), "yyyy-MM-dd HH:mm"),
      "",
      `${t("statistics.tasksCompleted")}: ${stats.tasksCompleted}`,
      `${t("statistics.tasksCreated")}: ${stats.tasksCreated}`,
      `${t("statistics.notesCreated")}: ${stats.notesCreated}`,
      `${t("statistics.focusMinutes")}: ${stats.focusMinutes}`,
      `${t("statistics.daysUsed")}: ${stats.daysUsed}`,
      `${t("statistics.streak")}: ${currentStreak}`,
      `${t("statistics.bestStreak")}: ${bestStreak}`,
      `${t("statistics.level")}: ${level} (${xp} XP)`,
      "",
      t("statistics.insights") + ":",
      ...(insights.length > 0 ? insights.map((i) => `- ${i}`) : [`- ${t("statistics.noInsights")}`]),
      "",
      `${t("statistics.last7Days")}:`,
      ...dayKeys.map(
        (d) =>
          `${toISODate(d)}: ${taskChart[dayKeys.indexOf(d)].value} ${t("statistics.tasksCompleted")}, ${focusChart[dayKeys.indexOf(d)].value} min`,
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zyra-stats-${format(new Date(), "yyyy-MM-dd")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t("statistics.reportExported"), "success");
  };

  const cards: { icon: LucideIcon; label: string; value: string | number; color: string }[] = [
    { icon: CheckCircle2, label: t("statistics.tasksCompleted"), value: stats.tasksCompleted, color: "#10b981" },
    { icon: ListTodo, label: t("statistics.tasksCreated"), value: stats.tasksCreated, color: "#0ea5e9" },
    { icon: StickyNote, label: t("statistics.notesCreated"), value: stats.notesCreated, color: "#f59e0b" },
    { icon: Timer, label: t("statistics.focusMinutes"), value: stats.focusMinutes, color: "#a855f7" },
    { icon: TrendingUp, label: t("statistics.daysUsed"), value: stats.daysUsed, color: "#f43f5e" },
    { icon: FolderKanban, label: t("statistics.projectsCreated"), value: stats.projectsCreated, color: "#6366f1" },
    { icon: CalendarClock, label: t("statistics.eventsCreated"), value: stats.calendarEventsCreated, color: "#14b8a6" },
    { icon: Target, label: t("statistics.goalsCompleted"), value: stats.goalsCompleted, color: "#eab308" },
  ];

  const unlockedIds = new Set(unlocked.map((a) => a.id));

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<TrendingUp size={20} />}
        title={t("statistics.title")}
        subtitle={t("statistics.subtitle")}
        actions={
          <Button variant="outline" icon={<Download size={14} />} onClick={exportReport}>
            {t("statistics.exportReport")}
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card relative overflow-hidden p-5">
          <div
            className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full opacity-25 blur-3xl"
            style={{ backgroundColor: "rgb(var(--c-accent))" }}
          />
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
            <Sparkles size={14} className="text-accent" /> {t("statistics.level")}
          </p>
          <p className="mt-2 flex items-end gap-2">
            <span className="text-4xl font-semibold leading-none tracking-tight">{level}</span>
            <span className="pb-0.5 text-xs text-muted">{xp} XP</span>
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[rgb(var(--c-accent))] to-[rgb(var(--bg-glow-2))] transition-all"
              style={{ width: `${(xpInLevel / levelSize) * 100}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-muted">
            {t("statistics.xpToNext", { xp: xpInLevel, next: levelSize })}
          </p>
        </div>

        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-orange-500/15 text-orange-400 shadow-[0_0_26px_-8px_rgb(251_146_60/0.7)]">
            <Flame size={26} />
          </span>
          <div>
            <p className="text-3xl font-semibold leading-none">{currentStreak}</p>
            <p className="mt-1 text-xs text-muted">{t("statistics.streak")}</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-lg font-semibold leading-none">{bestStreak}</p>
            <p className="mt-1 text-[10px] text-muted">{t("statistics.bestStreak")}</p>
          </div>
        </div>

        <div className="card p-5">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
            {t("statistics.insights")}
          </p>
          {insights.length === 0 ? (
            <p className="py-3 text-xs text-muted">{t("statistics.noInsights")}</p>
          ) : (
            <ul className="space-y-1.5">
              {insights.slice(0, 3).map((insight, i) => (
                <li key={i} className="flex items-start gap-2 text-xs leading-relaxed">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span>{insight}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card flex items-center gap-3 p-4">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${card.color}20`, color: card.color }}
              >
                <Icon size={19} />
              </span>
              <div className="min-w-0">
                <p className="text-xl font-semibold leading-none">{card.value}</p>
                <p className="mt-1 truncate text-[11px] text-muted">{card.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium">{t("statistics.heatmap")}</p>
            <div className="flex items-center gap-1 text-[10px] text-muted">
              {t("statistics.lessActive")}
              {[0, 1, 2, 3, 4].map((l) => (
                <span
                  key={l}
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{
                    backgroundColor:
                      l === 0 ? "rgb(255 255 255 / 0.07)" : `rgb(var(--c-accent) / ${0.22 + l * 0.19})`,
                  }}
                />
              ))}
              {t("statistics.moreActive")}
            </div>
          </div>
          <div className="flex gap-[3px] overflow-x-auto pb-1">
            {heatmap.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[3px]">
                {week.map((cell) => (
                  <span
                    key={cell.iso}
                    title={`${format(cell.date, "dd MMM yyyy")} · ${cell.tasks} ${t("statistics.tasksCompleted").toLowerCase()} · ${cell.minutes} min`}
                    className="h-3 w-3 rounded-[3px] transition hover:scale-125"
                    style={{
                      backgroundColor:
                        cell.level === 0
                          ? "rgb(255 255 255 / 0.06)"
                          : `rgb(var(--c-accent) / ${0.2 + cell.level * 0.19})`,
                      boxShadow: cell.level >= 3 ? `0 0 8px -2px rgb(var(--c-accent) / 0.7)` : undefined,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-muted/70">
            <span>{format(subDays(new Date(), 89), "d MMM")}</span>
            <span>{format(new Date(), "d MMM")}</span>
          </div>
        </div>

        <div className="card p-5">
          <p className="mb-3 text-sm font-medium">{t("statistics.completionRate")}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-[13px] border border-white/[0.07] bg-white/[0.04] p-3">
              <p className="text-xl font-semibold">{totalTasks}</p>
              <p className="mt-1 text-[10px] text-muted">{t("statistics.totalTasks")}</p>
            </div>
            <div className="rounded-[13px] border border-white/[0.07] bg-white/[0.04] p-3">
              <p className="text-xl font-semibold text-emerald-400">{completedTasks}</p>
              <p className="mt-1 text-[10px] text-muted">{t("statistics.completedTasks")}</p>
            </div>
            <div className="rounded-[13px] border border-white/[0.07] bg-white/[0.04] p-3">
              <p className="text-xl font-semibold">{rate}%</p>
              <p className="mt-1 text-[10px] text-muted">
                {t("statistics.pendingTasks")}: {pendingTasks}
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-4 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">{t("statistics.thisWeek")}</span>
              <span className="font-medium">
                {dayKeys.reduce((sum, d) => sum + taskChart[dayKeys.indexOf(d)].value, 0)}{" "}
                {t("statistics.tasksCompleted").toLowerCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">{t("statistics.last7Days")}</span>
              <span className="font-medium">
                {focusChart.reduce((sum, d) => sum + d.value, 0)} min
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">{t("focus.sessionsToday")}</span>
              <span className="font-medium">
                {sessions.filter((s) => s.mode === "work").length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">{t("dashboard.statNotes")}</span>
              <span className="font-medium">{notes.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">{t("nav.projects")}</span>
              <span className="font-medium">{projects.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">{t("nav.goals")}</span>
              <span className="font-medium">{goals.length}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <p className="mb-4 text-sm font-medium">{t("statistics.tasksPerDay")}</p>
          <BarChart data={taskChart} color="#10b981" />
        </div>
        <div className="card p-5">
          <p className="mb-4 text-sm font-medium">{t("statistics.focusPerDay")}</p>
          <BarChart data={focusChart} color="#a855f7" />
        </div>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Trophy size={15} className="text-amber-300" /> {t("statistics.achievements")}
          </p>
          <span className="chip">
            {ACHIEVEMENTS.filter((a) => unlockedIds.has(a.id)).length}/{ACHIEVEMENTS.length}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {ACHIEVEMENTS.map((def) => {
            const isUnlocked = unlockedIds.has(def.id);
            const Icon = ACH_ICONS[def.icon] ?? Trophy;
            const title = lang === "es" ? def.titleEs : def.titleEn;
            const desc = lang === "es" ? def.descEs : def.descEn;
            return (
              <div
                key={def.id}
                className={`flex items-start gap-2.5 rounded-[14px] border p-3 transition ${
                  isUnlocked
                    ? "border-amber-300/25 bg-amber-300/[0.07]"
                    : "border-white/[0.06] bg-white/[0.025]"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isUnlocked ? "text-amber-300" : "text-muted/40"
                  }`}
                  style={
                    isUnlocked
                      ? {
                          background:
                            "radial-gradient(circle at 30% 25%, rgb(251 191 36 / 0.35), rgb(251 191 36 / 0.08))",
                          boxShadow: "0 0 16px -4px rgb(251 191 36 / 0.6)",
                        }
                      : { backgroundColor: "rgb(255 255 255 / 0.04)" }
                  }
                >
                  {isUnlocked ? <Icon size={16} /> : <Lock size={13} />}
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-medium ${
                      isUnlocked ? "text-content" : "text-muted/60"
                    }`}
                  >
                    {title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-muted/80">
                    {desc}
                  </p>
                  <p
                    className={`mt-1 flex items-center gap-1 text-[9px] font-medium uppercase tracking-wider ${
                      isUnlocked ? "text-amber-300" : "text-muted/40"
                    }`}
                  >
                    {isUnlocked ? <CheckCircle2 size={9} /> : <Clock size={9} />}
                    {isUnlocked ? t("statistics.unlocked") : t("statistics.locked")}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
