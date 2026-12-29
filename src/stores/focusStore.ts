import { create } from "zustand";
import type { FocusMode, FocusSession } from "../types";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { repo } from "../lib/repo";
import { sendNotification, playChime } from "../lib/notify";
import { translate } from "../lib/i18n";
import { useSettingsStore } from "./settingsStore";
import { useStatsStore } from "./statsStore";
import { useUiStore } from "./uiStore";
import { pushNotification } from "./notificationStore";

function durationFor(mode: FocusMode): number {
  const s = useSettingsStore.getState().settings;
  const minutes =
    mode === "work"
      ? s.focusWorkMinutes
      : mode === "shortBreak"
        ? s.focusShortBreakMinutes
        : s.focusLongBreakMinutes;
  return Math.max(1, Math.round(minutes)) * 60;
}

let intervalId: number | null = null;

function clearTick() {
  if (intervalId !== null) {
    window.clearInterval(intervalId);
    intervalId = null;
  }
}

interface FocusState {
  sessions: FocusSession[];
  loaded: boolean;
  mode: FocusMode;
  running: boolean;
  secondsLeft: number;
  totalSeconds: number;
  cycleCount: number;
  startedAt: string | null;

  load: () => Promise<void>;
  setMode: (mode: FocusMode) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => Promise<void>;
  tick: () => Promise<void>;
}

export const useFocusStore = create<FocusState>((set, get) => ({
  sessions: [],
  loaded: false,
  mode: "work",
  running: false,
  secondsLeft: durationFor("work"),
  totalSeconds: durationFor("work"),
  cycleCount: 0,
  startedAt: null,

  async load() {
    const sessions = await repo.getCollection<FocusSession>("focusSessions");
    set({ sessions, loaded: true });
  },

  setMode(mode) {
    clearTick();
    const secs = durationFor(mode);
    set({
      mode,
      running: false,
      secondsLeft: secs,
      totalSeconds: secs,
      startedAt: null,
    });
  },

  start() {
    if (get().running) return;
    const state = get();
    const secs = state.secondsLeft > 0 ? state.secondsLeft : durationFor(state.mode);
    set({
      running: true,
      secondsLeft: secs,
      totalSeconds: state.totalSeconds > 0 ? state.totalSeconds : secs,
      startedAt: state.startedAt ?? nowISO(),
    });
    clearTick();
    intervalId = window.setInterval(() => {
      void get().tick();
    }, 1000);
  },

  pause() {
    clearTick();
    set({ running: false });
  },

  reset() {
    clearTick();
    const secs = durationFor(get().mode);
    set({ running: false, secondsLeft: secs, totalSeconds: secs, startedAt: null });
  },

  async skip() {
    clearTick();
    const state = get();
    if (state.mode === "work") {
      const next: FocusMode =
        (state.cycleCount + 1) % useSettingsStore.getState().settings.focusLongBreakEvery === 0
          ? "longBreak"
          : "shortBreak";
      set({ running: false, mode: next, secondsLeft: durationFor(next), totalSeconds: durationFor(next), startedAt: null });
    } else {
      set({ running: false, mode: "work", secondsLeft: durationFor("work"), totalSeconds: durationFor("work"), startedAt: null });
    }
  },

  async tick() {
    const state = get();
    if (!state.running) return;
    if (state.secondsLeft > 1) {
      set({ secondsLeft: state.secondsLeft - 1 });
      return;
    }
    clearTick();
    const settings = useSettingsStore.getState().settings;
    const lang = settings.language;
    if (state.mode === "work") {
      const minutes = Math.max(1, Math.round(state.totalSeconds / 60));
      const session: FocusSession = {
        id: newId("focus"),
        mode: "work",
        minutes,
        startedAt: state.startedAt ?? nowISO(),
        completedAt: nowISO(),
      };
        await repo.put("focusSessions", session.id, session);
      const sessions = [...get().sessions, session];
      const cycleCount = state.cycleCount + 1;
      const nextMode: FocusMode =
        cycleCount % Math.max(1, settings.focusLongBreakEvery) === 0
          ? "longBreak"
          : "shortBreak";
      set({
        running: false,
        sessions,
        cycleCount,
        mode: nextMode,
        secondsLeft: durationFor(nextMode),
        totalSeconds: durationFor(nextMode),
        startedAt: null,
      });
      const stats = useStatsStore.getState().stats;
      const todayKey = new Date().toISOString().slice(0, 10);
      const prevActivity = stats.activityByDay ?? {};
      const prevDay = prevActivity[todayKey] ?? { tasks: 0, minutes: 0 };
      await useStatsStore.getState().bump({
        focusMinutes: stats.focusMinutes + minutes,
        activityByDay: {
          ...prevActivity,
          [todayKey]: { tasks: prevDay.tasks, minutes: prevDay.minutes + minutes },
        },
      });
      const title = translate(lang, "focus.sessionComplete");
      const body = translate(lang, "focus.sessionCompleteBody");
      if (settings.notifications) void sendNotification(title, body);
      if (settings.soundsEnabled) playChime("focus");
      useUiStore.getState().toast(title, "success");
      await pushNotification({ kind: "focus", title, body, refId: null });
      if (settings.focusAutoStart) {
        window.setTimeout(() => {
          const current = get();
          if (!current.running) current.start();
        }, 1000);
      }
    } else {
      set({
        running: false,
        mode: "work",
        secondsLeft: durationFor("work"),
        totalSeconds: durationFor("work"),
        startedAt: null,
      });
      const title = translate(lang, "focus.breakComplete");
      const body = translate(lang, "focus.breakCompleteBody");
      if (settings.notifications) void sendNotification(title, body);
      if (settings.soundsEnabled) playChime("reminder");
      useUiStore.getState().toast(title, "info");
      if (settings.focusAutoStart) {
        window.setTimeout(() => {
          const current = get();
          if (!current.running) current.start();
        }, 1000);
      }
    }
  },
}));

export function syncFocusDurations(): void {
  const state = useFocusStore.getState();
  if (!state.running) {
    const secs = durationFor(state.mode);
    useFocusStore.setState({ secondsLeft: secs, totalSeconds: secs });
  }
}
