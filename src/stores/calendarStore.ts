import { createCollectionStore } from "./collectionStore";
import type { CalendarEvent } from "../types";
import { newId } from "../lib/ids";
import { nowISO, todayISO } from "../lib/date";
import { format } from "date-fns";
import { eventOccursOn } from "../lib/eventRecurrence";
import { sendNotification, playChime } from "../lib/notify";
import { translate } from "../lib/i18n";
import { useStatsStore } from "./statsStore";
import { useSettingsStore } from "./settingsStore";
import { useUiStore } from "./uiStore";
import { pushNotification } from "./notificationStore";

export const useCalendarStore = createCollectionStore<CalendarEvent>("calendarEvents");

export const EVENT_COLORS = [
  "#dc2626",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#0ea5e9",
  "#6366f1",
  "#a855f7",
  "#ec4899",
];

export async function createEvent(partial: Partial<CalendarEvent> = {}): Promise<CalendarEvent> {
  const now = nowISO();
  const event: CalendarEvent = {
    id: newId("event"),
    title: "",
    description: "",
    date: todayISO(),
    startTime: "09:00",
    endTime: "10:00",
    color: "#dc2626",
    recurrence: "none",
    lastNotifiedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
  await useCalendarStore.getState().add(event);
  const stats = useStatsStore.getState().stats;
  const dayKey = todayISO();
  const prevActivity = stats.activityByDay ?? {};
  const day = prevActivity[dayKey] ?? { tasks: 0, minutes: 0 };
  await useStatsStore.getState().bump({
    calendarEventsCreated: stats.calendarEventsCreated + 1,
    activityByDay: { ...prevActivity, [dayKey]: { tasks: day.tasks + 1, minutes: day.minutes } },
  });
  return event;
}

export async function updateEvent(id: string, patch: Partial<CalendarEvent>): Promise<void> {
  await useCalendarStore.getState().update(id, { ...patch, updatedAt: nowISO() });
}

export async function checkDueEvents(): Promise<void> {
  const events = useCalendarStore.getState().items;
  const settings = useSettingsStore.getState().settings;
  const today = todayISO();
  const nowMin = format(new Date(), "HH:mm");
  for (const ev of events) {
    if (ev.startTime !== nowMin) continue;
    if (!eventOccursOn(ev, today)) continue;
    const key = `${today}_${ev.startTime}`;
    if (ev.lastNotifiedAt === key) continue;
    const title = translate(settings.language, "calendar.eventNotificationTitle");
    const body = `${ev.startTime} · ${ev.title}`;
    if (settings.notifications) void sendNotification(title, body);
    if (settings.soundsEnabled) playChime("reminder");
    useUiStore.getState().toast(`${title}: ${ev.title}`, "info");
    await pushNotification({ kind: "system", title, body, refId: ev.id });
    await updateEvent(ev.id, { lastNotifiedAt: key });
  }
}
