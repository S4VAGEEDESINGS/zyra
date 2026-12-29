import { create } from "zustand";
import type { StatsData } from "../types";
import { repo } from "../lib/repo";
import { nowISO, todayISO } from "../lib/date";

const COLLECTION = "stats";
const ID = "main";

export function defaultStats(): StatsData {
  return {
    tasksCompleted: 0,
    notesCreated: 0,
    focusMinutes: 0,
    daysUsed: 0,
    lastUsedDate: "",
    tasksCreated: 0,
    projectsCreated: 0,
    goalsCompleted: 0,
    calendarEventsCreated: 0,
    updatedAt: nowISO(),
  };
}

interface StatsState {
  stats: StatsData;
  loaded: boolean;
  load: () => Promise<void>;
  bump: (patch: Partial<StatsData>) => Promise<void>;
  touchDay: () => Promise<void>;
  setStats: (stats: StatsData) => Promise<void>;
}

export const useStatsStore = create<StatsState>((set, get) => ({
  stats: defaultStats(),
  loaded: false,

  async load() {
    const stored = await repo.getItem(COLLECTION, ID);
    const stats = stored
      ? { ...defaultStats(), ...(stored.data as Partial<StatsData>) }
      : defaultStats();
    if (!stored) {
      await repo.put(COLLECTION, ID, stats);
    }
    set({ stats, loaded: true });
  },

  async bump(patch) {
    const next: StatsData = { ...get().stats, ...patch, updatedAt: nowISO() };
    set({ stats: next });
    await repo.put(COLLECTION, ID, next);
    const { checkAchievements } = await import("./achievementStore");
    await checkAchievements();
  },

  async touchDay() {
    const today = todayISO();
    const current = get().stats;
    if (current.lastUsedDate === today) return;
    await get().bump({
      lastUsedDate: today,
      daysUsed: current.daysUsed + 1,
    });
  },

  async setStats(stats) {
    const next = { ...defaultStats(), ...stats };
    set({ stats: next });
    await repo.put(COLLECTION, ID, next);
  },
}));
