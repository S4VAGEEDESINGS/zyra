import { createCollectionStore } from "./collectionStore";
import type { Project } from "../types";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { useStatsStore } from "./statsStore";

export const useProjectStore = createCollectionStore<Project>("projects");

export const PROJECT_COLORS = [
  "#dc2626",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#0ea5e9",
  "#6366f1",
  "#a855f7",
  "#ec4899",
];

export async function createProject(name: string, color: string, description = ""): Promise<Project> {
  const now = nowISO();
  const project: Project = {
    id: newId("project"),
    name,
    description,
    color,
    createdAt: now,
    updatedAt: now,
  };
  await useProjectStore.getState().add(project);
  const stats = useStatsStore.getState().stats;
  await useStatsStore.getState().bump({ projectsCreated: stats.projectsCreated + 1 });
  return project;
}

export async function updateProject(id: string, patch: Partial<Project>): Promise<void> {
  await useProjectStore.getState().update(id, { ...patch, updatedAt: nowISO() });
}
