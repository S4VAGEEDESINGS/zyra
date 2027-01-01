import { getISODay, parseISO } from "date-fns";
import { createCollectionStore } from "./collectionStore";
import type { DailyHabit, HabitCompletion } from "../types";
import { newId } from "../lib/ids";
import { nowISO, todayISO } from "../lib/date";

export const useHabitStore = createCollectionStore<DailyHabit>("habits");
export const useHabitCompletionStore = createCollectionStore<HabitCompletion>("habitCompletions");

export const HABIT_COLORS = [
  "#0066ff",
  "#34c759",
  "#ff9f0a",
  "#ff3b30",
  "#af52de",
  "#5ac8fa",
  "#30d158",
  "#ff453a",
];

export const ALL_HABIT_DAYS = [1, 2, 3, 4, 5, 6, 7];

export function habitDays(habit: Pick<DailyHabit, "days">): number[] {
  return habit.days && habit.days.length > 0 ? habit.days : ALL_HABIT_DAYS;
}

export function isHabitScheduled(habit: Pick<DailyHabit, "days">, date: Date | string): boolean {
  const d = typeof date === "string" ? parseISO(date) : date;
  if (Number.isNaN(d.getTime())) return false;
  return habitDays(habit).includes(getISODay(d));
}

export async function createHabit(
  name: string,
  color: string,
  days: number[] = ALL_HABIT_DAYS,
): Promise<DailyHabit> {
  const now = nowISO();
  const habit: DailyHabit = {
    id: newId("habit"),
    name,
    color,
    days: [...days].sort((a, b) => a - b),
    createdAt: now,
    updatedAt: now,
  };
  await useHabitStore.getState().add(habit);
  return habit;
}

export async function updateHabit(
  id: string,
  patch: Partial<Pick<DailyHabit, "name" | "color" | "days">>,
): Promise<void> {
  const next = { ...patch, updatedAt: nowISO() };
  if (patch.days) next.days = [...patch.days].sort((a, b) => a - b);
  await useHabitStore.getState().update(id, next);
}

export function canToggleHabit(
  habit: Pick<DailyHabit, "days">,
  date: string,
  today: string = todayISO(),
): boolean {
  return date === today && isHabitScheduled(habit, date);
}

export async function toggleHabitCompletion(habitId: string, date: string): Promise<void> {
  const habit = useHabitStore.getState().items.find((h) => h.id === habitId);
  if (!habit) return;
  if (!canToggleHabit(habit, date)) return;
  const store = useHabitCompletionStore.getState();
  const existing = store.items.find((c) => c.habitId === habitId && c.date === date);
  if (existing) {
    await store.remove(existing.id);
  } else {
    const now = nowISO();
    await store.add({
      id: newId("hc"),
      habitId,
      date,
      createdAt: now,
      updatedAt: now,
    });
  }
}
