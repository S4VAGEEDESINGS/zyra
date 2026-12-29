import { createCollectionStore } from "./collectionStore";
import type { Goal } from "../types";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { useStatsStore } from "./statsStore";

export const useGoalStore = createCollectionStore<Goal>("goals");

export const GOAL_COLORS = [
  "#dc2626",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#0ea5e9",
  "#6366f1",
  "#a855f7",
  "#ec4899",
];

export function goalIsComplete(goal: Goal): boolean {
  return goal.target > 0 && goal.current >= goal.target;
}

export async function createGoal(partial: Partial<Goal> & { title: string }): Promise<Goal> {
  const now = nowISO();
  const goal: Goal = {
    id: newId("goal"),
    description: "",
    target: 1,
    current: 0,
    unit: "",
    deadline: null,
    color: "#dc2626",
    milestones: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
  await useGoalStore.getState().add(goal);
  return goal;
}

export async function updateGoal(id: string, patch: Partial<Goal>): Promise<void> {
  const current = useGoalStore.getState().items.find((g) => g.id === id);
  const before = current ? goalIsComplete(current) : false;
  await useGoalStore.getState().update(id, { ...patch, updatedAt: nowISO() });
  const updated = useGoalStore.getState().items.find((g) => g.id === id);
  const after = updated ? goalIsComplete(updated) : false;
  if (!before && after) {
    const stats = useStatsStore.getState().stats;
    await useStatsStore.getState().bump({ goalsCompleted: stats.goalsCompleted + 1 });
  }
}
