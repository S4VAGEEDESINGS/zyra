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
} from "lucide-react";
import { addDays } from "date-fns";
import type { DailyHabit, Goal } from "../types";
import { useT } from "../lib/i18n";
import { formatDayLabel, toISODate, todayISO, weekDays, intlLocale } from "../lib/date";
import { newId } from "../lib/ids";
import {
  HABIT_COLORS,
  createHabit,
  toggleHabitCompletion,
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
  PageHeader,
  ProgressBar,
} from "../components/ui";

export function GoalsView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const goals = useGoalStore((s) => s.items);
  const [tab, setTab] = useState<"goals" | "habits">("goals");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);

  const active = goals.filter((g) => !goalIsComplete(g));
  const completed = goals.filter((g) => goalIsComplete(g));

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const renderCard = (goal: Goal) => {
    const pct = goal.target > 0 ? goal.current / goal.target : 0;
    const complete = goalIsComplete(goal);
    return (
      <div key={goal.id} className="card group relative overflow-hidden p-4">
        <div className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: goal.color }} />
        <div className="flex items-start justify-between gap-2 pl-2">
          <div className="min-w-0">
            <h3 className={`truncate font-medium ${complete ? "text-muted line-through" : ""}`}>
              {goal.title}
            </h3>
            {goal.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{goal.description}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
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

        <div className="mt-4 pl-2">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-muted">
              {t("goals.progress", {
                current: goal.current,
                target: goal.target,
                unit: goal.unit,
              })}
            </span>
            <span className="font-medium">{Math.round(pct * 100)}%</span>
          </div>
          <ProgressBar value={pct} color={goal.color} />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 pl-2">
          {goal.deadline ? (
            <span className="flex items-center gap-1 text-[11px] text-muted">
              <CalendarDays size={12} /> {formatDayLabel(goal.deadline, lang)}
            </span>
          ) : (
            <span />
          )}
          {!complete && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void updateGoal(goal.id, { current: Math.max(0, goal.current - 1) })}
                className="h-7 w-7 rounded-lg border border-white/[0.085] text-muted transition hover:bg-hover hover:text-content"
                aria-label={t("goals.decrement")}
              >
                <Minus size={14} className="mx-auto" />
              </button>
              <button
                type="button"
                onClick={() => void updateGoal(goal.id, { current: goal.current + 1 })}
                className="flex h-7 items-center gap-1 rounded-lg bg-accent/15 px-2.5 text-xs font-medium text-accent transition hover:bg-accent/25"
              >
                <Plus size={13} /> 1
              </button>
            </div>
          )}
        </div>

        {goal.milestones.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-white/[0.085] pt-3 pl-2">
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
                className="flex w-full items-center gap-2 text-left text-xs"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                    milestone.done
                      ? "border-transparent text-white"
                      : "border-white/[0.085] text-transparent hover:border-accent"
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
      <PageHeader
        icon={<Target size={20} />}
        title={t("goals.title")}
        subtitle={t("goals.subtitle")}
        actions={
          <>
            <div className="segmented">
              <button
                type="button"
                onClick={() => setTab("goals")}
                className={`segmented-item flex items-center gap-1.5 ${
                  tab === "goals" ? "active active-accent" : ""
                }`}
              >
                <Target size={13} /> {t("goals.tabGoals")}
              </button>
              <button
                type="button"
                onClick={() => setTab("habits")}
                className={`segmented-item flex items-center gap-1.5 ${
                  tab === "habits" ? "active active-accent" : ""
                }`}
              >
                <CheckSquare size={13} /> {t("goals.tabHabits")}
              </button>
            </div>
            {tab === "goals" && (
              <Button icon={<Plus size={16} />} onClick={openNew}>
                {t("goals.newGoal")}
              </Button>
            )}
          </>
        }
      />

      {tab === "habits" ? (
        <HabitsPanel />
      ) : goals.length === 0 ? (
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
      ) : (
        <div className="space-y-6">
          {active.length > 0 && (
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                {t("goals.active")} · {active.length}
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {active.map(renderCard)}
              </div>
            </div>
          )}
          {completed.length > 0 && (
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                {t("goals.completedSection")} · {completed.length}
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {completed.map(renderCard)}
              </div>
            </div>
          )}
        </div>
      )}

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

  const habitStreak = (habitId: string): number => {
    let streak = 0;
    let cursor = isDone(habitId, today) ? new Date() : addDays(new Date(), -1);
    for (let i = 0; i < 365; i++) {
      if (!isDone(habitId, toISODate(cursor))) break;
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  };

  const totalCells = habits.length * 7;
  const doneCells = habits.reduce(
    (sum, h) => sum + days.filter((d) => isDone(h.id, toISODate(d))).length,
    0,
  );
  const weekPct = totalCells > 0 ? Math.round((doneCells / totalCells) * 100) : 0;

  const best = habits
    .map((h) => ({
      h,
      pct: Math.round(
        (days.filter((d) => isDone(h.id, toISODate(d))).length / 7) * 100,
      ),
    }))
    .sort((a, b) => b.pct - a.pct);

  const weekRange = `${new Intl.DateTimeFormat(intlLocale(lang), { day: "numeric", month: "short" }).format(days[0])} – ${new Intl.DateTimeFormat(intlLocale(lang), { day: "numeric", month: "short" }).format(days[6])}`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted">{t("goals.weekTotal")}</p>
          <p className="mt-1 text-2xl font-semibold">{weekPct}%</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[rgb(var(--c-accent))] to-[rgb(var(--bg-glow-2))]"
              style={{ width: `${weekPct}%` }}
            />
          </div>
        </div>
        <div className="card p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted">{t("goals.bestHabit")}</p>
          <p className="mt-1 truncate text-lg font-semibold">
            {best[0]?.pct ? `${best[0].h.name} · ${best[0].pct}%` : "—"}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted">{t("goals.needsWork")}</p>
          <p className="mt-1 truncate text-lg font-semibold">
            {best.length > 1 ? `${best[best.length - 1].h.name} · ${best[best.length - 1].pct}%` : "—"}
          </p>
        </div>
      </div>

      <div className="card overflow-hidden p-4">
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
          <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
            {t("goals.newHabit")}
          </Button>
        </div>

        {habits.length === 0 ? (
          <EmptyState
            icon={<CheckSquare size={22} />}
            title={t("goals.noHabits")}
            hint={t("goals.noHabitsHint")}
            action={
              <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
                {t("goals.newHabit")}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-separate border-spacing-0">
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
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium ${
                              isToday ? "bg-accent accent-fg" : ""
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
                  const done = days.filter((d) => isDone(habit.id, toISODate(d))).length;
                  const streak = habitStreak(habit.id);
                  return (
                    <tr key={habit.id} className="group">
                      <td className="border-t border-white/[0.07] py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: habit.color, boxShadow: `0 0 8px ${habit.color}88` }}
                          />
                          <span className="min-w-0 flex-1 truncate text-sm">{habit.name}</span>
                          {streak >= 3 && (
                            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-medium text-orange-400">
                              <Flame size={10} /> {streak}
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label={t("common.delete")}
                            onClick={() => setDeleting(habit)}
                            className="shrink-0 text-muted/50 opacity-100 transition hover:text-red-400 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                      {days.map((d) => {
                        const iso = toISODate(d);
                        const doneDay = isDone(habit.id, iso);
                        const isFuture = iso > today;
                        return (
                          <td key={iso} className="border-t border-white/[0.07] py-2.5 text-center">
                            <button
                              type="button"
                              disabled={isFuture}
                              onClick={() => void toggleHabitCompletion(habit.id, iso)}
                              className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full border transition ${
                                doneDay
                                  ? "border-transparent accent-fg"
                                  : "border-white/[0.14] text-transparent hover:border-accent/50"
                              } ${isFuture ? "cursor-not-allowed opacity-25" : ""}`}
                              style={
                                doneDay
                                  ? {
                                      backgroundColor: habit.color,
                                      boxShadow: `0 4px 12px -5px ${habit.color}`,
                                    }
                                  : undefined
                              }
                            >
                              <Check size={14} />
                            </button>
                          </td>
                        );
                      })}
                      <td className="border-t border-white/[0.07] py-2.5 text-center">
                        <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-muted">
                          {done}/7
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

      <HabitModal open={modalOpen} onClose={() => setModalOpen(false)} />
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

function HabitModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [color, setColor] = useState(HABIT_COLORS[0]);

  useEffect(() => {
    if (!open) return;
    setName("");
    setColor(HABIT_COLORS[Math.floor(Math.random() * HABIT_COLORS.length)]);
  }, [open]);

  const save = async () => {
    if (!name.trim()) return;
    await createHabit(name.trim(), color);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("goals.newHabit")}
      widthClass="max-w-sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={!name.trim()}>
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
          <label className="label">{t("common.color")}</label>
          <ColorPicker value={color} colors={HABIT_COLORS} onChange={setColor} />
        </div>
      </div>
    </Modal>
  );
}
