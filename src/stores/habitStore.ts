import { createCollectionStore } from "./collectionStore";
import type { DailyHabit, HabitCompletion } from "../types";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";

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

export async function createHabit(name: string, color: string): Promise<DailyHabit> {
  const now = nowISO();
  const habit: DailyHabit = {
    id: newId("habit"),
    name,
    color,
    createdAt: now,
    updatedAt: now,
  };
  await useHabitStore.getState().add(habit);
  return habit;
}

export async function toggleHabitCompletion(habitId: string, date: string): Promise<void> {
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
