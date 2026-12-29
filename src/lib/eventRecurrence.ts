import {
  differenceInCalendarDays,
  lastDayOfMonth,
  parseISO,
} from "date-fns";
import type { CalendarEvent } from "../types";

export function eventOccursOn(ev: CalendarEvent, iso: string): boolean {
  if (ev.date === iso) return true;
  const rec = ev.recurrence ?? "none";
  if (rec === "none" || iso < ev.date) return false;
  const base = parseISO(ev.date);
  const d = parseISO(iso);
  if (rec === "daily") return true;
  if (rec === "weekly") return differenceInCalendarDays(d, base) % 7 === 0;
  if (rec === "monthly") {
    const baseDay = base.getDate();
    const dLast = lastDayOfMonth(d).getDate();
    return d.getDate() === Math.min(baseDay, dLast);
  }
  if (rec === "yearly") {
    return d.getMonth() === base.getMonth() && d.getDate() === base.getDate();
  }
  return false;
}
