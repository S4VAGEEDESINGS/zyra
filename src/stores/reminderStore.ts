import { addDays, addMonths, format, parseISO } from "date-fns";
import { createCollectionStore } from "./collectionStore";
import type { Reminder } from "../types";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { sendNotification, playChime } from "../lib/notify";
import { translate } from "../lib/i18n";
import { useSettingsStore } from "./settingsStore";
import { useUiStore } from "./uiStore";
import { pushNotification } from "./notificationStore";

export const useReminderStore = createCollectionStore<Reminder>("reminders");

const INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm";

export function toInputDateTime(date: Date): string {
  return format(date, INPUT_FORMAT);
}

export async function createReminder(partial: Partial<Reminder> = {}): Promise<Reminder> {
  const now = nowISO();
  const reminder: Reminder = {
    id: newId("reminder"),
    title: "",
    datetime: toInputDateTime(new Date(Date.now() + 60 * 60 * 1000)),
    repeat: "none",
    enabled: true,
    lastTriggeredAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
  await useReminderStore.getState().add(reminder);
  return reminder;
}

export async function updateReminder(id: string, patch: Partial<Reminder>): Promise<void> {
  await useReminderStore.getState().update(id, { ...patch, updatedAt: nowISO() });
}

function nextOccurrence(reminder: Reminder, now: number): string {
  let date = parseISO(reminder.datetime);
  if (Number.isNaN(date.getTime())) return reminder.datetime;
  const step = reminder.repeat === "daily" ? 1 : reminder.repeat === "weekly" ? 7 : 1;
  let guard = 0;
  do {
    date = reminder.repeat === "monthly" ? addMonths(date, 1) : addDays(date, step);
    guard += 1;
  } while (date.getTime() <= now && guard < 500);
  return format(date, INPUT_FORMAT);
}

export async function snoozeReminder(id: string, minutes = 10): Promise<void> {
  const reminder = useReminderStore.getState().items.find((r) => r.id === id);
  if (!reminder) return;
  const next = new Date(Date.now() + minutes * 60 * 1000);
  await updateReminder(id, {
    datetime: toInputDateTime(next),
    enabled: true,
    lastTriggeredAt: null,
  });
}

export async function checkDueReminders(): Promise<void> {
  const items = useReminderStore.getState().items;
  const now = Date.now();
  const settings = useSettingsStore.getState().settings;
  for (const r of items) {
    if (!r.enabled) continue;
    const due = new Date(r.datetime).getTime();
    if (Number.isNaN(due) || due > now) continue;
    if (r.repeat === "none" && r.lastTriggeredAt) continue;
    const title = translate(settings.language, "reminders.notificationTitle");
    if (settings.notifications) void sendNotification(title, r.title);
    if (settings.soundsEnabled) playChime("reminder");
    useUiStore.getState().toast(`${title}: ${r.title}`, "info");
    await pushNotification({ kind: "reminder", title, body: r.title, refId: r.id });
    if (r.repeat === "none") {
      await updateReminder(r.id, { enabled: false, lastTriggeredAt: nowISO() });
    } else {
      await updateReminder(r.id, {
        datetime: nextOccurrence(r, now),
        lastTriggeredAt: nowISO(),
      });
    }
  }
}
