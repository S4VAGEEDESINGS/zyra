import { addDays, addMonths, format } from "date-fns";
import { createCollectionStore } from "./collectionStore";
import type { Recurrence, Task, TaskStatus } from "../types";
import { newId } from "../lib/ids";
import { nowISO, todayISO } from "../lib/date";
import { playChime } from "../lib/notify";
import { useStatsStore } from "./statsStore";
import { useSettingsStore } from "./settingsStore";

export const useTaskStore = createCollectionStore<Task>("tasks");

export function nextRecurrenceDate(dueDate: string | null, recurrence: Recurrence): string {
  if (recurrence === "none") return dueDate ?? todayISO();
  const base = dueDate ? new Date(`${dueDate}T00:00:00`) : new Date();
  const next =
    recurrence === "daily"
      ? addDays(base, 1)
      : recurrence === "weekly"
        ? addDays(base, 7)
        : addMonths(base, 1);
  return format(next, "yyyy-MM-dd");
}

export function newTask(partial: Partial<Task> = {}): Task {
  const now = nowISO();
  return {
    id: newId("task"),
    title: "",
    description: "",
    projectId: null,
    priority: "medium",
    status: "todo",
    dueDate: null,
    tags: [],
    subtasks: [],
    recurrence: "none",
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    ...partial,
  };
}

export async function createTask(
  partial: Partial<Task> & { title: string },
): Promise<Task> {
  const task = newTask(partial);
  await useTaskStore.getState().add(task);
  const stats = useStatsStore.getState().stats;
  await useStatsStore.getState().bump({ tasksCreated: stats.tasksCreated + 1 });
  return task;
}

export async function updateTask(id: string, patch: Partial<Task>): Promise<void> {
  await useTaskStore.getState().update(id, { ...patch, updatedAt: nowISO() });
}

export async function setTaskStatus(
  task: Task,
  status: TaskStatus,
  order?: number,
): Promise<void> {
  if (task.status === status) return;
  if (status === "done") {
    await toggleTaskDone(task);
    if (order !== undefined) await updateTask(task.id, { order });
    return;
  }
  await updateTask(task.id, {
    status,
    completedAt: null,
    order: order ?? task.order,
  });
}

export async function toggleTaskDone(task: Task): Promise<void> {
  const nowDone = task.status !== "done";
  await useTaskStore
    .getState()
    .update(task.id, {
      status: nowDone ? "done" : "todo",
      completedAt: nowDone ? nowISO() : null,
      updatedAt: nowISO(),
    });
  if (nowDone) {
    const stats = useStatsStore.getState().stats;
    const recurrence = task.recurrence ?? "none";
    const createdRecurring = recurrence !== "none";
    if (createdRecurring) {
      const next = newTask({
        title: task.title,
        description: task.description,
        projectId: task.projectId,
        priority: task.priority,
        dueDate: nextRecurrenceDate(task.dueDate, recurrence),
        tags: [...task.tags],
        subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
        recurrence,
      });
      await useTaskStore.getState().add(next);
    }
    const prevActivity = stats.activityByDay ?? {};
    const dayKey = todayISO();
    const day = prevActivity[dayKey] ?? { tasks: 0, minutes: 0 };
    await useStatsStore.getState().bump({
      tasksCompleted: stats.tasksCompleted + 1,
      tasksCreated: stats.tasksCreated + (createdRecurring ? 1 : 0),
      activityByDay: {
        ...prevActivity,
        [dayKey]: { tasks: day.tasks + 1, minutes: day.minutes },
      },
    });
    if (useSettingsStore.getState().settings.soundsEnabled) playChime("success");
  }
}

export async function clearCompletedTasks(): Promise<void> {
  const store = useTaskStore.getState();
  const done = store.items.filter((t) => t.status === "done");
  for (const t of done) await store.remove(t.id);
}
