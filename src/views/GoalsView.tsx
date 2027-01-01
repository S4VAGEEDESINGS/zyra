import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Target,
  Pencil,
  Trash2,
  Minus,
  CalendarDays,
  Check,
  Flame,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Trophy,
  ListChecks,
  Clock,
  Repeat,
} from "lucide-react";
import { addDays, differenceInCalendarDays, parseISO } from "date-fns";
import type { DailyHabit, Goal } from "../types";
import { useT } from "../lib/i18n";
import { formatDayLabel, toISODate, todayISO, weekDays, intlLocale } from "../lib/date";
import { newId } from "../lib/ids";
import {
  ALL_HABIT_DAYS,
  HABIT_COLORS,
  canToggleHabit,
  createHabit,
  habitDays,
  isHabitScheduled,
  toggleHabitCompletion,
  updateHabit,
  useHabitCompletionStore,
  useHabitStore,
} from "../stores/habitStore";
import {
  useGoalStore,
  createGoal,
  updateGoal,
  goalIsComplete,
  GOAL_COLORS,
} from "../stores/goalStore";
import { useSettingsStore } from "../stores/settingsStore";
import {
  Button,
  ColorPicker,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  ProgressBar,
} from "../components/ui";
import type { ReactNode } from "react";

function habitStreakFor(
  habit: DailyHabit,
  doneSet: Set<string>,
  today: string,
): number {
  let streak = 0;
  let cursor = new Date();
  for (let i = 0; i < 730; i++) {
    const iso = toISODate(cursor);
    if (isHabitScheduled(habit, cursor)) {
      if (doneSet.has(`${habit.id}|${iso}`)) {
        streak += 1;
      } else if (iso !== today) {
        break;
      }
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function StatTile({
  icon,
  label,
  value,
  color,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/[0.14] px-3.5 py-3 backdrop-blur-sm">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}24`, color }}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted">
          {label}
        </p>
        <p className="truncate text-lg font-semibold leading-tight tabular-nums">{value}</p>
      </div>
    </div>
  );
}

function SectionHeading({
  icon,
  title,
  count,
  color,
  action,
}: {
  icon: ReactNode;
  title: string;
  count?: string;
  color: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <span
        className="flex h-9 w-9 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}24`, color }}
      >
        {icon}
      </span>
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      {count && (
        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted">
          {count}
        </span>
      )}
      {action && <div className="ml-auto flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function GoalsView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const goals = useGoalStore((s) => s.items);
  const habits = useHabitStore((s) => s.items);
  const completions = useHabitCompletionStore((s) => s.items);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const today = todayISO();

  const active = goals.filter((g) => !goalIsComplete(g));
  const completed = goals.filter((g) => goalIsComplete(g));

  const doneSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of completions) set.add(`${c.habitId}|${c.date}`);
    return set;
  }, [completions]);

  const scheduledToday = habits.filter((h) => isHabitScheduled(h, today));
  const doneToday = scheduledToday.filter((h) => doneSet.has(`${h.id}|${today}`)).length;
  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const renderCard = (goal: Goal) => {
    const pct = goal.target > 0 ? Math.min(1, goal.current / goal.target) : 0;
    const pctLabel = Math.round(pct * 100);
    const complete = goalIsComplete(goal);
    const doneMilestones = goal.milestones.filter((m) => m.done).length;
    const deadlineDays = goal.deadline
      ? differenceInCalendarDays(parseISO(goal.deadline), new Date())
      : null;
    const deadlineTone =
      deadlineDays === null
        ? ""
        : deadlineDays < 0
          ? "bg-red-500/15 text-red-400"
          : deadlineDays === 0
            ? "bg-orange-500/15 text-orange-400"
            : "bg-white/[0.05] text-muted";
    return (
      <div
        key={goal.id}
        className="card group relative flex flex-col overflow-hidden p-5 transition hover:border-white/[0.14]"
      >
        <div
          className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full opacity-20 blur-2xl transition group-hover:opacity-35"
          style={{ backgroundColor: goal.color }}
        />
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background: `linear-gradient(90deg, ${goal.color}, transparent)`,
          }}
        />
        <div className="relative flex items-start gap-3">
          <span
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: `${goal.color}24`,
              color: goal.color,
              boxShadow: `0 8px 20px -12px ${goal.color}`,
            }}
          >
            {complete ? <Trophy size={18} /> : <Target size={18} />}
          </span>
          <div className="min-w-0 flex-1">
            <h3
              className={`truncate font-semibold ${complete ? "text-muted line-through" : ""}`}
            >
              {goal.title}
            </h3>
            {goal.description ? (
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{goal.description}</p>
            ) : (
              <p className="mt-0.5 text-[11px] text-muted/60">
                {complete ? t("goals.completedGoal") : t("goals.active")}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
            <IconButton
              label={t("common.edit")}
              onClick={() => {
                setEditing(goal);
                setModalOpen(true);
              }}
            >
              <Pencil size={14} />
            </IconButton>
            <IconButton label={t("common.delete")} onClick={() => setDeleting(goal)}>
              <Trash2 size={14} />
            </IconButton>
          </div>
        </div>

        <div className="relative mt-5">
          <div className="mb-1.5 flex items-end justify-between gap-2">
            <span className="text-xs text-muted">
              {t("goals.progress", {
                current: goal.current,
                target: goal.target,
                unit: goal.unit,
              })}
            </span>
            <span
              className="text-2xl font-semibold leading-none tabular-nums"
              style={{ color: complete ? goal.color : undefined }}
            >
              {pctLabel}
              <span className="ml-0.5 text-xs font-medium text-muted">%</span>
            </span>
          </div>
          <ProgressBar value={pct} color={goal.color} />
        </div>

        <div className="relative mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {goal.deadline && (
              <span
                className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${deadlineTone}`}
              >
                <CalendarDays size={11} />
                {formatDayLabel(goal.deadline, lang)}
                {!complete && deadlineDays !== null && deadlineDays >= 1 && (
                  <span className="opacity-80">
                    · {t("goals.daysLeft", { days: deadlineDays })}
                  </span>
                )}
                {!complete && deadlineDays === 0 && (
                  <span className="opacity-80">· {t("goals.dueToday")}</span>
                )}
                {!complete && deadlineDays !== null && deadlineDays < 0 && (
                  <span className="opacity-80">· {t("goals.overdue")}</span>
                )}
              </span>
            )}
            {goal.milestones.length > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-muted">
                <ListChecks size={11} /> {doneMilestones}/{goal.milestones.length}
              </span>
            )}
          </div>
          {!complete ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  void updateGoal(goal.id, { current: Math.max(0, goal.current - 1) })
                }
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.085] text-muted transition hover:bg-hover hover:text-content"
                aria-label={t("goals.decrement")}
              >
                <Minus size={14} />
              </button>
              <button
                type="button"
                onClick={() => void updateGoal(goal.id, { current: goal.current + 1 })}
                className="flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition hover:brightness-125"
                style={{
                  backgroundColor: `${goal.color}26`,
                  color: goal.color,
                }}
              >
                <Plus size={14} /> 1
              </button>
            </div>
          ) : (
            <span
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{ backgroundColor: `${goal.color}24`, color: goal.color }}
            >
              <Check size={12} /> {t("goals.completedGoal")}
            </span>
          )}
        </div>

        {goal.milestones.length > 0 && (
          <div className="relative mt-4 space-y-1 border-t border-white/[0.07] pt-3">
            {goal.milestones.map((milestone) => (
              <button
                key={milestone.id}
                type="button"
                onClick={() =>
                  void updateGoal(goal.id, {
                    milestones: goal.milestones.map((m) =>
                      m.id === milestone.id ? { ...m, done: !m.done } : m,
                    ),
                  })
                }
                className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left text-xs transition hover:bg-white/[0.03]"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                    milestone.done
                      ? "border-transparent text-white"
                      : "border-white/[0.14] text-transparent hover:border-accent"
                  }`}
                  style={milestone.done ? { backgroundColor: goal.color } : undefined}
                >
                  <Check size={11} />
                </span>
                <span className={milestone.done ? "text-muted line-through" : ""}>
                  {milestone.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="animate-fade-in">
      <div className="relative mb-8 overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-white/[0.07] via-white/[0.03] to-transparent p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-20 -top-24 h-60 w-60 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[rgb(var(--bg-glow-2))]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Target size={24} />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{t("goals.title")}</h1>
            <p className="mt-0.5 text-sm text-muted">{t("goals.subtitle")}</p>
          </div>
          <div className="ml-auto">
            <Button icon={<Plus size={15} />} onClick={openNew}>
              {t("goals.newGoal")}
            </Button>
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            icon={<Target size={17} />}
            label={t("goals.statActive")}
            value={String(active.length)}
            color="#6366f1"
          />
          <StatTile
            icon={<Trophy size={17} />}
            label={t("goals.statDone")}
            value={String(completed.length)}
            color="#22c55e"
          />
          <StatTile
            icon={<CheckSquare size={17} />}
            label={t("goals.statHabits")}
            value={String(habits.length)}
            color="#f59e0b"
          />
          <StatTile
            icon={<Flame size={17} />}
            label={t("goals.statToday")}
            value={t("goals.todayCount", {
              done: doneToday,
              total: scheduledToday.length,
            })}
            color="#0ea5e9"
          />
        </div>
      </div>

      <section>
        <SectionHeading
          icon={<Target size={17} />}
          title={t("goals.sectionGoals")}
          count={String(goals.length)}
          color="#6366f1"
          action={
            <Button
              variant="outline"
              icon={<Plus size={14} />}
              onClick={openNew}
            >
              {t("goals.newGoal")}
            </Button>
          }
        />
        {goals.length === 0 ? (
          <div className="card p-2">
            <EmptyState
              icon={<Target size={22} />}
              title={t("goals.noGoals")}
              hint={t("goals.noGoalsHint")}
              action={
                <Button icon={<Plus size={15} />} onClick={openNew}>
                  {t("goals.newGoal")}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="space-y-7">
            {active.length > 0 && (
              <div>
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {t("goals.active")} · {active.length}
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {active.map(renderCard)}
                </div>
              </div>
            )}
            {completed.length > 0 && (
              <div>
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {t("goals.completedSection")} · {completed.length}
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {completed.map(renderCard)}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="mt-10">
        <SectionHeading
          icon={<CheckSquare size={17} />}
          title={t("goals.sectionHabits")}
          count={String(habits.length)}
          color="#f59e0b"
        />
        <HabitsPanel />
      </section>

      <GoalModal open={modalOpen} goal={editing} onClose={() => setModalOpen(false)} />
      <ConfirmDialog
        open={deleting !== null}
        title={t("common.deleteConfirmTitle")}
        text={deleting?.title ?? ""}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void useGoalStore.getState().remove(deleting.id);
        }}
      />
    </div>
  );
}

function GoalModal({
  open,
  goal,
  onClose,
}: {
  open: boolean;
  goal: Goal | null;
  onClose: () => void;
}) {
  const t = useT();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState("10");
  const [current, setCurrent] = useState("0");
  const [unit, setUnit] = useState("");
  const [deadline, setDeadline] = useState("");
  const [color, setColor] = useState(GOAL_COLORS[0]);
  const [milestones, setMilestones] = useState<Goal["milestones"]>([]);
  const [newMilestone, setNewMilestone] = useState("");

  useEffect(() => {
    if (!open) return;
    if (goal) {
      setTitle(goal.title);
      setDescription(goal.description);
      setTarget(String(goal.target));
      setCurrent(String(goal.current));
      setUnit(goal.unit);
      setDeadline(goal.deadline ?? "");
      setColor(goal.color);
      setMilestones(goal.milestones);
    } else {
      setTitle("");
      setDescription("");
      setTarget("10");
      setCurrent("0");
      setUnit("");
      setDeadline("");
      setColor(GOAL_COLORS[Math.floor(Math.random() * GOAL_COLORS.length)]);
      setMilestones([]);
    }
    setNewMilestone("");
  }, [open, goal]);

  const save = async () => {
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      description: description.trim(),
      target: Math.max(1, Number(target) || 1),
      current: Math.max(0, Number(current) || 0),
      unit: unit.trim(),
      deadline: deadline || null,
      color,
      milestones,
    };
    if (goal) {
      await updateGoal(goal.id, payload);
    } else {
      await createGoal(payload);
    }
    onClose();
  };

  const addMilestone = () => {
    if (!newMilestone.trim()) return;
    setMilestones([...milestones, { id: newId("ms"), title: newMilestone.trim(), done: false }]);
    setNewMilestone("");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? t("goals.editGoal") : t("goals.newGoal")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={!title.trim()}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">{t("goals.goalTitle")}</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("goals.goalTitlePlaceholder")}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("goals.goalDescription")}</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="input resize-none"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">{t("goals.current")}</label>
            <input type="number" min={0} value={current} onChange={(e) => setCurrent(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">{t("goals.target")}</label>
            <input type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">{t("goals.unit")}</label>
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder={t("goals.unitPlaceholder")}
              className="input"
            />
          </div>
        </div>
        <div>
          <label className="label">{t("goals.deadline")}</label>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">{t("common.color")}</label>
          <ColorPicker value={color} colors={GOAL_COLORS} onChange={setColor} />
        </div>
        <div>
          <label className="label">{t("goals.milestones")}</label>
          <div className="space-y-1.5">
            {milestones.map((m) => (
              <div key={m.id} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.045] px-2.5 py-1.5">
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={(e) =>
                    setMilestones(
                      milestones.map((x) => (x.id === m.id ? { ...x, done: e.target.checked } : x)),
                    )
                  }
                  className="h-4 w-4 accent-[rgb(var(--c-accent))]"
                />
                <span className={`flex-1 text-sm ${m.done ? "text-muted line-through" : ""}`}>
                  {m.title}
                </span>
                <IconButton
                  label={t("common.delete")}
                  onClick={() => setMilestones(milestones.filter((x) => x.id !== m.id))}
                >
                  <Minus size={13} />
                </IconButton>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                value={newMilestone}
                onChange={(e) => setNewMilestone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addMilestone();
                }}
                placeholder={t("goals.milestonePlaceholder")}
                className="input"
              />
              <Button variant="outline" onClick={addMilestone}>
                {t("goals.addMilestone")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------ Daily habits ------------------------------ */

function HabitsPanel() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const habits = useHabitStore((s) => s.items);
  const completions = useHabitCompletionStore((s) => s.items);
  const [weekOffset, setWeekOffset] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyHabit | null>(null);
  const [deleting, setDeleting] = useState<DailyHabit | null>(null);
  const today = todayISO();

  const anchor = useMemo(() => addDays(new Date(), weekOffset * 7), [weekOffset]);
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const dayNames = t("calendar.weekdays").split(",");

  const completedSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of completions) set.add(`${c.habitId}|${c.date}`);
    return set;
  }, [completions]);

  const isDone = (habitId: string, iso: string) => completedSet.has(`${habitId}|${iso}`);

  const scheduledInWeek = (habit: DailyHabit) =>
    days.filter((d) => isHabitScheduled(habit, d)).length;
  const doneInWeek = (habit: DailyHabit) =>
    days.filter((d) => isDone(habit.id, toISODate(d))).length;

  const totalCells = habits.reduce((sum, h) => sum + scheduledInWeek(h), 0);
  const doneCells = habits.reduce((sum, h) => sum + doneInWeek(h), 0);
  const weekPct = totalCells > 0 ? Math.round((doneCells / totalCells) * 100) : 0;

  const ranked = habits
    .map((h) => {
      const scheduled = scheduledInWeek(h);
      const done = doneInWeek(h);
      return { h, pct: scheduled > 0 ? Math.round((done / scheduled) * 100) : 0 };
    })
    .sort((a, b) => b.pct - a.pct);

  const weekRange = `${new Intl.DateTimeFormat(intlLocale(lang), { day: "numeric", month: "short" }).format(days[0])} – ${new Intl.DateTimeFormat(intlLocale(lang), { day: "numeric", month: "short" }).format(days[6])}`;

  const openNewHabit = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const scheduleSummary = (habit: DailyHabit): string => {
    const list = habitDays(habit);
    if (list.length === 7) return t("goals.allDays");
    return list.map((d) => dayNames[d - 1] ?? "").join(" ");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card relative overflow-hidden p-4">
          <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-accent/15 blur-2xl" />
          <div className="relative flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <Repeat size={15} />
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t("goals.weekTotal")}
            </p>
          </div>
          <div className="relative mt-3 flex items-end justify-between gap-2">
            <p className="text-3xl font-semibold leading-none tabular-nums">{weekPct}%</p>
            <span className="pb-0.5 text-[11px] tabular-nums text-muted">
              {doneCells}/{totalCells}
            </span>
          </div>
          <div className="relative mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[rgb(var(--c-accent))] to-[rgb(var(--bg-glow-2))] transition-all"
              style={{ width: `${weekPct}%` }}
            />
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: "#f59e0b26", color: "#f59e0b" }}
            >
              <Trophy size={15} />
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t("goals.bestHabit")}
            </p>
          </div>
          <p className="mt-3 truncate text-lg font-semibold">
            {ranked[0] && scheduledInWeek(ranked[0].h) > 0
              ? `${ranked[0].h.name} · ${ranked[0].pct}%`
              : "—"}
          </p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: "#f9731626", color: "#f97316" }}
            >
              <Flame size={15} />
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t("goals.needsWork")}
            </p>
          </div>
          <p className="mt-3 truncate text-lg font-semibold">
            {ranked.length > 1 ? `${ranked[ranked.length - 1].h.name} · ${ranked[ranked.length - 1].pct}%` : "—"}
          </p>
        </div>
      </div>

      <div className="card overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <IconButton label={t("calendar.prev")} onClick={() => setWeekOffset((w) => w - 1)}>
              <ChevronLeft size={17} />
            </IconButton>
            <Button variant="outline" onClick={() => setWeekOffset(0)}>
              {t("goals.today")}
            </Button>
            <IconButton label={t("calendar.next")} onClick={() => setWeekOffset((w) => w + 1)}>
              <ChevronRight size={17} />
            </IconButton>
            <span className="ml-2 text-sm font-medium capitalize">{weekRange}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 text-[11px] text-muted sm:flex">
              <Clock size={12} /> {t("goals.onlyToday")}
            </span>
            <Button icon={<Plus size={15} />} onClick={openNewHabit}>
              {t("goals.newHabit")}
            </Button>
          </div>
        </div>

        {habits.length === 0 ? (
          <EmptyState
            icon={<CheckSquare size={22} />}
            title={t("goals.noHabits")}
            hint={t("goals.noHabitsHint")}
            action={
              <Button icon={<Plus size={15} />} onClick={openNewHabit}>
                {t("goals.newHabit")}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-separate border-spacing-0">
              <thead>
                <tr>
                  <th className="pb-3 text-left text-[10px] font-semibold uppercase tracking-wider text-muted">
                    {t("goals.habitName")}
                  </th>
                  {days.map((d, i) => {
                    const iso = toISODate(d);
                    const isToday = iso === today;
                    return (
                      <th key={iso} className="pb-3 text-center">
                        <span
                          className={`inline-flex flex-col items-center gap-0.5 text-[10px] ${
                            isToday ? "text-accent" : "text-muted"
                          }`}
                        >
                          <span>{dayNames[i]}</span>
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-medium ${
                              isToday ? "bg-accent accent-fg shadow-lg shadow-accent/25" : ""
                            }`}
                          >
                            {d.getDate()}
                          </span>
                        </span>
                      </th>
                    );
                  })}
                  <th className="pb-3 text-center text-[10px] font-semibold uppercase tracking-wider text-muted">
                    {t("goals.weekTotal")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {habits.map((habit) => {
                  const done = doneInWeek(habit);
                  const scheduled = scheduledInWeek(habit);
                  const streak = habitStreakFor(habit, completedSet, today);
                  return (
                    <tr key={habit.id} className="group">
                      <td className="border-t border-white/[0.07] py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold"
                            style={{
                              backgroundColor: `${habit.color}24`,
                              color: habit.color,
                              boxShadow: `0 8px 18px -12px ${habit.color}`,
                            }}
                          >
                            {habit.name.trim().charAt(0).toUpperCase() || "•"}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-medium">{habit.name}</span>
                              {streak >= 3 && (
                                <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-medium text-orange-400">
                                  <Flame size={10} /> {streak}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted">
                              <CalendarDays size={10} /> {scheduleSummary(habit)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                            <IconButton
                              label={t("goals.editHabit")}
                              onClick={() => {
                                setEditing(habit);
                                setModalOpen(true);
                              }}
                            >
                              <Pencil size={13} />
                            </IconButton>
                            <IconButton label={t("common.delete")} onClick={() => setDeleting(habit)}>
                              <Trash2 size={13} />
                            </IconButton>
                          </div>
                        </div>
                      </td>
                      {days.map((d) => {
                        const iso = toISODate(d);
                        const isTodayCol = iso === today;
                        const scheduledDay = isHabitScheduled(habit, d);
                        const doneDay = isDone(habit.id, iso);
                        const canMark = canToggleHabit(habit, iso, today);
                        const isFuture = iso > today;
                        return (
                          <td
                            key={iso}
                            className={`border-t border-white/[0.07] py-3 text-center ${
                              isTodayCol ? "bg-accent/[0.04]" : ""
                            }`}
                          >
                            {!scheduledDay ? (
                              <span
                                title={t("goals.restDay")}
                                className="mx-auto flex h-8 w-8 items-center justify-center"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-white/[0.1]" />
                              </span>
                            ) : !canMark ? (
                              <span
                                title={t("goals.onlyToday")}
                                className={`mx-auto flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-full border ${
                                  doneDay
                                    ? "border-transparent accent-fg opacity-60"
                                    : "border-white/[0.1] opacity-40"
                                } ${isFuture ? "border-dashed" : ""}`}
                                style={
                                  doneDay
                                    ? { backgroundColor: habit.color }
                                    : undefined
                                }
                              >
                                {doneDay && <Check size={15} />}
                              </span>
                            ) : (
                              <button
                                type="button"
                                title={t("goals.scheduleHint")}
                                onClick={() => void toggleHabitCompletion(habit.id, iso)}
                                className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border transition ${
                                  doneDay
                                    ? "border-transparent accent-fg"
                                    : "border-white/[0.14] text-transparent hover:border-accent/60 hover:bg-accent/5"
                                }`}
                                style={
                                  doneDay
                                    ? {
                                        backgroundColor: habit.color,
                                        boxShadow: `0 6px 16px -8px ${habit.color}`,
                                      }
                                    : undefined
                                }
                              >
                                <Check size={15} />
                              </button>
                            )}
                          </td>
                        );
                      })}
                      <td className="border-t border-white/[0.07] py-3 text-center">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] px-2 py-0.5 text-xs font-medium tabular-nums text-muted">
                          {done}/{scheduled}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <HabitModal
        open={modalOpen}
        habit={editing}
        onClose={() => setModalOpen(false)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t("common.deleteConfirmTitle")}
        text={`${deleting?.name ?? ""} — ${t("goals.deleteHabitConfirm")}`}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const habitId = deleting.id;
          const related = useHabitCompletionStore.getState().items.filter((c) => c.habitId === habitId);
          void (async () => {
            for (const c of related) await useHabitCompletionStore.getState().remove(c.id);
            await useHabitStore.getState().remove(habitId);
          })();
        }}
      />
    </div>
  );
}

function HabitModal({
  open,
  habit,
  onClose,
}: {
  open: boolean;
  habit: DailyHabit | null;
  onClose: () => void;
}) {
  const t = useT();
  const dayNames = t("calendar.weekdays").split(",");
  const [name, setName] = useState("");
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [days, setDays] = useState<number[]>(ALL_HABIT_DAYS);

  useEffect(() => {
    if (!open) return;
    if (habit) {
      setName(habit.name);
      setColor(habit.color);
      setDays(habitDays(habit));
    } else {
      setName("");
      setColor(HABIT_COLORS[Math.floor(Math.random() * HABIT_COLORS.length)]);
      setDays(ALL_HABIT_DAYS);
    }
  }, [open, habit]);

  const toggleDay = (d: number) => {
    setDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b),
    );
  };

  const save = async () => {
    if (!name.trim() || days.length === 0) return;
    if (habit) {
      await updateHabit(habit.id, { name: name.trim(), color, days });
    } else {
      await createHabit(name.trim(), color, days);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={habit ? t("goals.editHabit") : t("goals.newHabit")}
      widthClass="max-w-md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={!name.trim() || days.length === 0}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">{t("goals.habitName")}</label>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
            }}
            placeholder={t("goals.habitNamePlaceholder")}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("goals.schedule")}</label>
          <div className="grid grid-cols-7 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const selected = days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleDay(d)}
                  className={`h-9 rounded-xl border text-[11px] font-semibold transition ${
                    selected
                      ? "border-transparent accent-fg shadow-md"
                      : "border-white/[0.085] bg-white/[0.03] text-muted hover:border-white/[0.18] hover:text-content"
                  }`}
                  style={
                    selected
                      ? { backgroundColor: color, boxShadow: `0 6px 14px -8px ${color}` }
                      : undefined
                  }
                >
                  {dayNames[d - 1]}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted">{t("goals.scheduleHint")}</p>
        </div>
        <div>
          <label className="label">{t("common.color")}</label>
          <ColorPicker value={color} colors={HABIT_COLORS} onChange={setColor} />
        </div>
      </div>
    </Modal>
  );
}
