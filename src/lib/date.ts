import {
  format,
  formatDistanceToNow,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO,
} from "date-fns";
import { de, enUS, es, fr, ptBR } from "date-fns/locale";
import type { Language } from "../types";

const LOCALES = { en: enUS, es, fr, de, pt: ptBR } as const;

export function dateLocale(lang: Language) {
  return LOCALES[lang] ?? enUS;
}

const INTL_LOCALES: Record<Language, string> = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  pt: "pt-BR",
};

export function intlLocale(lang: Language): string {
  return INTL_LOCALES[lang] ?? "en-US";
}

let prefs: { dateFormat: string; timeFormat: "HH:mm" | "hh:mm a" } = {
  dateFormat: "yyyy-MM-dd",
  timeFormat: "HH:mm",
};

export function setDatePrefs(p: {
  dateFormat?: string;
  timeFormat?: "HH:mm" | "hh:mm a";
}): void {
  prefs = { ...prefs, ...p };
}

export function formatDatePrefs(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  if (Number.isNaN(d.getTime())) return typeof date === "string" ? date : "";
  return format(d, prefs.dateFormat || "yyyy-MM-dd");
}

export function formatTimePrefs(date: Date | string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return format(d, prefs.timeFormat === "hh:mm a" ? "hh:mm a" : "HH:mm");
}

export function formatDateTimePrefs(date: Date | string): string {
  return `${formatDatePrefs(date)} ${formatTimePrefs(date)}`;
}

export function toISODate(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function formatDayLabel(iso: string, lang: Language): string {
  const date = parseISO(iso);
  if (isToday(date)) return lang === "es" ? "Hoy" : "Today";
  if (isTomorrow(date)) return lang === "es" ? "Mañana" : "Tomorrow";
  if (isYesterday(date)) return lang === "es" ? "Ayer" : "Yesterday";
  return formatDatePrefs(date);
}

export function formatTimeAgo(iso: string, lang: Language): string {
  return formatDistanceToNow(parseISO(iso), {
    addSuffix: true,
    locale: dateLocale(lang),
  });
}

export function formatClock(date: Date): string {
  return formatTimePrefs(date);
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function weekDays(base: Date): Date[] {
  const start = new Date(base);
  const day = start.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + diff);
  start.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function monthMatrix(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const startDay = first.getDay() === 0 ? 6 : first.getDay() - 1;
  const start = new Date(year, month, 1 - startDay);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}
