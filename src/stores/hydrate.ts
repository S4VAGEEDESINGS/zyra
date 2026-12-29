import { useSettingsStore } from "./settingsStore";
import { useStatsStore } from "./statsStore";
import { useAchievementStore } from "./achievementStore";
import { useTaskStore } from "./taskStore";
import { useProjectStore } from "./projectStore";
import {
  useNoteGroupStore,
  useNoteStore,
  useQuickNoteStore,
} from "./noteStore";
import { useCalendarStore } from "./calendarStore";
import { useGoalStore } from "./goalStore";
import { useReminderStore } from "./reminderStore";
import { useFocusStore, syncFocusDurations } from "./focusStore";
import { useNotificationStore } from "./notificationStore";
import { useHabitCompletionStore, useHabitStore } from "./habitStore";

export async function hydrateAll(): Promise<void> {
  await useSettingsStore.getState().load();
  await Promise.all([
    useStatsStore.getState().load(),
    useAchievementStore.getState().load(),
    useTaskStore.getState().load(),
    useProjectStore.getState().load(),
    useNoteStore.getState().load(),
    useQuickNoteStore.getState().load(),
    useNoteGroupStore.getState().load(),
    useCalendarStore.getState().load(),
    useGoalStore.getState().load(),
    useReminderStore.getState().load(),
    useFocusStore.getState().load(),
    useNotificationStore.getState().load(),
    useHabitStore.getState().load(),
    useHabitCompletionStore.getState().load(),
  ]);
  syncFocusDurations();
}
