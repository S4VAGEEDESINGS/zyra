import { create } from "zustand";
import type { Achievement, StatsData } from "../types";
import { repo } from "../lib/repo";
import { useStatsStore } from "./statsStore";

export interface AchievementDef {
  id: string;
  icon: string;
  metric: keyof Pick<
    StatsData,
    | "tasksCompleted"
    | "notesCreated"
    | "focusMinutes"
    | "daysUsed"
    | "projectsCreated"
    | "goalsCompleted"
  >;
  goal: number;
  titleEn: string;
  titleEs: string;
  descEn: string;
  descEs: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first-task",
    icon: "check",
    metric: "tasksCompleted",
    goal: 1,
    titleEn: "First steps",
    titleEs: "Primeros pasos",
    descEn: "Complete your first task",
    descEs: "Completa tu primera tarea",
  },
  {
    id: "ten-tasks",
    icon: "check",
    metric: "tasksCompleted",
    goal: 10,
    titleEn: "Getting things done",
    titleEs: "Manos a la obra",
    descEn: "Complete 10 tasks",
    descEs: "Completa 10 tareas",
  },
  {
    id: "fifty-tasks",
    icon: "check",
    metric: "tasksCompleted",
    goal: 50,
    titleEn: "Productivity machine",
    titleEs: "Máquina de productividad",
    descEn: "Complete 50 tasks",
    descEs: "Completa 50 tareas",
  },
  {
    id: "first-note",
    icon: "note",
    metric: "notesCreated",
    goal: 1,
    titleEn: "Writer",
    titleEs: "Escritor",
    descEn: "Create your first note",
    descEs: "Crea tu primera nota",
  },
  {
    id: "ten-notes",
    icon: "note",
    metric: "notesCreated",
    goal: 10,
    titleEn: "Idea collector",
    titleEs: "Coleccionista de ideas",
    descEn: "Create 10 notes",
    descEs: "Crea 10 notas",
  },
  {
    id: "first-focus",
    icon: "timer",
    metric: "focusMinutes",
    goal: 25,
    titleEn: "In the zone",
    titleEs: "En la zona",
    descEn: "Focus for 25 minutes",
    descEs: "Enfócate durante 25 minutos",
  },
  {
    id: "ten-hours-focus",
    icon: "timer",
    metric: "focusMinutes",
    goal: 600,
    titleEn: "Deep worker",
    titleEs: "Trabajo profundo",
    descEn: "Focus for 10 hours in total",
    descEs: "Acumula 10 horas de enfoque",
  },
  {
    id: "first-project",
    icon: "folder",
    metric: "projectsCreated",
    goal: 1,
    titleEn: "Organizer",
    titleEs: "Organizador",
    descEn: "Create your first project",
    descEs: "Crea tu primer proyecto",
  },
  {
    id: "first-goal",
    icon: "target",
    metric: "goalsCompleted",
    goal: 1,
    titleEn: "Goal getter",
    titleEs: "Cumple metas",
    descEn: "Complete your first goal",
    descEs: "Completa tu primera meta",
  },
  {
    id: "week-streak",
    icon: "flame",
    metric: "daysUsed",
    goal: 7,
    titleEn: "Week regular",
    titleEs: "Constancia semanal",
    descEn: "Use ZYRA for 7 days",
    descEs: "Usa ZYRA durante 7 días",
  },
];

interface AchievementState {
  items: Achievement[];
  loaded: boolean;
  load: () => Promise<void>;
}

export const useAchievementStore = create<AchievementState>((set) => ({
  items: [],
  loaded: false,
  async load() {
    const items = await repo.getCollection<Achievement>("achievements");
    set({ items, loaded: true });
  },
}));

export async function checkAchievements(): Promise<Achievement[]> {
  const stats = useStatsStore.getState().stats;
  const unlocked = useAchievementStore.getState().items;
  const unlockedIds = new Set(unlocked.map((a) => a.id));
  const newly: Achievement[] = [];
  for (const def of ACHIEVEMENTS) {
    if (unlockedIds.has(def.id)) continue;
    if (stats[def.metric] >= def.goal) {
      const item: Achievement = { id: def.id, unlockedAt: new Date().toISOString() };
      await repo.put("achievements", item.id, item);
      newly.push(item);
    }
  }
  if (newly.length > 0) {
    useAchievementStore.setState({ items: [...unlocked, ...newly] });
  }
  return newly;
}
