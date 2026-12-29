import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, format } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Trash2,
  Clock,
  Pencil,
  BellRing,
} from "lucide-react";
import type { CalendarEvent, EventRecurrence, Reminder } from "../types";
import { eventOccursOn } from "../lib/eventRecurrence";
import { useT, type TKey } from "../lib/i18n";
import {
  intlLocale,
  dateLocale,
  monthMatrix,
  weekDays,
  toISODate,
  todayISO,
} from "../lib/date";
import {
  useCalendarStore,
  createEvent,
  updateEvent,
  EVENT_COLORS,
} from "../stores/calendarStore";
import { useReminderStore } from "../stores/reminderStore";
import { useSettingsStore } from "../stores/settingsStore";
import {
  Button,
  ColorPicker,
  ConfirmDialog,
  IconButton,
  Modal,
} from "../components/ui";
import { RemindersPanel } from "./RemindersView";

type MainTab = "calendar" | "reminders";
type ViewMode = "month" | "week" | "day";

const REMINDER_COLOR = "#f59e0b";
const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 54;
const TOTAL_HEIGHT = (END_HOUR - START_HOUR) * HOUR_HEIGHT + 12;
const HALF_HOURS = Array.from(
  { length: (END_HOUR - START_HOUR) * 2 },
  (_, i) => i,
);
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

const REPEAT_LABEL: Record<Reminder["repeat"], TKey> = {
  none: "reminders.repeatNone",
  daily: "reminders.repeatDaily",
  weekly: "reminders.repeatWeekly",
  monthly: "reminders.repeatMonthly",
};

function toMin(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

interface DayItem {
  key: string;
  time: string;
  endTime?: string;
  title: string;
  color: string;
  reminder: boolean;
  event?: CalendarEvent;
  reminderItem?: Reminder;
}

interface LaidOutEvent {
  event: CalendarEvent;
  top: number;
  height: number;
  left: string;
  width: string;
}

function layoutEvents(list: CalendarEvent[]): LaidOutEvent[] {
  const items = list
    .map((ev) => {
      const s = toMin(ev.startTime);
      let e = ev.endTime ? toMin(ev.endTime) : s + 60;
      if (e <= s) e = s + 60;
      return { ev, s, e, lane: 0 };
    })
    .filter((x) => x.s < END_HOUR * 60 && x.e > START_HOUR * 60)
    .sort((a, b) => a.s - b.s || a.e - b.e);

  const out: LaidOutEvent[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -1;

  const flush = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    for (const it of cluster) {
      let lane = laneEnds.findIndex((end) => end <= it.s);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(0);
      }
      laneEnds[lane] = it.e;
      it.lane = lane;
    }
    const lanes = laneEnds.length;
    const widthPct = 100 / lanes;
    for (const it of cluster) {
      const s = Math.max(it.s, START_HOUR * 60);
      const e = Math.min(it.e, END_HOUR * 60);
      out.push({
        event: it.ev,
        top: ((s - START_HOUR * 60) / 60) * HOUR_HEIGHT,
        height: Math.max(((e - s) / 60) * HOUR_HEIGHT - 2, 20),
        left: `calc(${it.lane * widthPct}% + 3px)`,
        width: `calc(${widthPct}% - 5px)`,
      });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const it of items) {
    if (cluster.length > 0 && it.s >= clusterEnd) flush();
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  flush();
  return out;
}

export function CalendarView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const events = useCalendarStore((s) => s.items);
  const reminders = useReminderStore((s) => s.items);
  const [tab, setTab] = useState<MainTab>("calendar");
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(todayISO());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [deleting, setDeleting] = useState<CalendarEvent | null>(null);
  const [now, setNow] = useState(() => new Date());
  const gridScrollRef = useRef<HTMLDivElement>(null);

  const today = todayISO();

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const formatters = useMemo(() => {
    const loc = intlLocale(lang);
    return {
      long: new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long" }),
      short: new Intl.DateTimeFormat(loc, { weekday: "short", day: "numeric", month: "short" }),
      weekday: new Intl.DateTimeFormat(loc, { weekday: "short" }),
    };
  }, [lang]);

  const longDay = (iso: string) => formatters.long.format(new Date(`${iso}T00:00:00`));
  const shortDay = (iso: string) => formatters.short.format(new Date(`${iso}T00:00:00`));

  const days = useMemo(() => {
    if (viewMode === "week") return weekDays(cursor);
    if (viewMode === "day") return [new Date(`${selected}T00:00:00`)];
    const matrix = monthMatrix(cursor.getFullYear(), cursor.getMonth());
    const weeks: Date[][] = [];
    for (let i = 0; i < matrix.length; i += 7) weeks.push(matrix.slice(i, i + 7));
    while (
      weeks.length > 5 &&
      weeks[weeks.length - 1].every((d) => d.getMonth() !== cursor.getMonth())
    ) {
      weeks.pop();
    }
    return weeks.flat();
  }, [cursor, viewMode, selected]);
  const dayNames = t("calendar.weekdays").split(",");

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const day of days) {
      const iso = toISODate(day);
      const list = events
        .filter((event) => eventOccursOn(event, iso))
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      if (list.length > 0) map.set(iso, list);
    }
    return map;
  }, [events, days]);

  const remindersByDay = useMemo(() => {
    const map = new Map<string, Reminder[]>();
    for (const reminder of reminders) {
      if (!reminder.enabled) continue;
      const datePart = reminder.datetime.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) continue;
      const list = map.get(datePart) ?? [];
      list.push(reminder);
      map.set(datePart, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.datetime.localeCompare(b.datetime));
    }
    return map;
  }, [reminders]);

  const activeReminders = useMemo(
    () => reminders.filter((reminder) => reminder.enabled).length,
    [reminders],
  );

  const combineDay = (iso: string): DayItem[] => {
    const dayEvents = eventsByDay.get(iso) ?? [];
    const dayReminders = remindersByDay.get(iso) ?? [];
    const items: DayItem[] = [
      ...dayEvents.map((event) => ({
        key: `e-${event.id}`,
        time: event.startTime,
        endTime: event.endTime,
        title: event.title,
        color: event.color,
        reminder: false,
        event,
      })),
      ...dayReminders.map((reminder) => ({
        key: `r-${reminder.id}`,
        time: reminder.datetime.slice(11, 16),
        title: reminder.title,
        color: REMINDER_COLOR,
        reminder: true,
        reminderItem: reminder,
      })),
    ];
    return items.sort((a, b) => a.time.localeCompare(b.time));
  };

  const selectedItems = useMemo(
    () => combineDay(selected),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eventsByDay, remindersByDay, selected],
  );

  const upcoming = useMemo(() => {
    const out: (DayItem & { date: string })[] = [];
    const start = new Date();
    for (let i = 0; i < 21; i++) {
      const iso = toISODate(addDays(start, i));
      for (const event of events) {
        if (eventOccursOn(event, iso)) {
          out.push({
            key: `e-${event.id}-${iso}`,
            time: event.startTime,
            endTime: event.endTime,
            title: event.title,
            color: event.color,
            reminder: false,
            event,
            date: iso,
          });
        }
      }
      for (const reminder of remindersByDay.get(iso) ?? []) {
        out.push({
          key: `r-${reminder.id}`,
          time: reminder.datetime.slice(11, 16),
          title: reminder.title,
          color: REMINDER_COLOR,
          reminder: true,
          reminderItem: reminder,
          date: iso,
        });
      }
    }
    return out
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .slice(0, 7);
  }, [events, remindersByDay]);

  const summaryEvents = useMemo(() => {
    const ids = new Set<string>();
    for (const day of days) {
      const iso = toISODate(day);
      for (const event of events) {
        if (eventOccursOn(event, iso)) ids.add(event.id);
      }
    }
    return ids.size;
  }, [days, events]);

  const summaryReminders = useMemo(() => {
    const ids = new Set<string>();
    for (const day of days) {
      for (const reminder of remindersByDay.get(toISODate(day)) ?? []) {
        ids.add(reminder.id);
      }
    }
    return ids.size;
  }, [days, remindersByDay]);

  useEffect(() => {
    if (viewMode === "month" || tab !== "calendar") return;
    const el = gridScrollRef.current;
    if (!el) return;
    let target = 8 * 60;
    for (const day of days) {
      const list = eventsByDay.get(toISODate(day)) ?? [];
      for (const event of list) {
        target = Math.min(target, toMin(event.startTime));
      }
    }
    const top = ((target - START_HOUR * 60) / 60) * HOUR_HEIGHT - 16;
    el.scrollTop = Math.max(0, top);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, tab]);

  const changeRange = (delta: number) => {
    if (viewMode === "week") {
      setCursor(addDays(cursor, delta * 7));
    } else if (viewMode === "day") {
      const next = addDays(new Date(`${selected}T00:00:00`), delta);
      setSelected(toISODate(next));
      setCursor(next);
    } else {
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));
    }
  };

  const switchView = (mode: ViewMode) => {
    if (mode === viewMode) return;
    if (mode === "month") {
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
    } else {
      setCursor(new Date(`${selected}T00:00:00`));
    }
    setViewMode(mode);
  };

  const goToday = () => {
    const current = new Date();
    setSelected(today);
    setCursor(viewMode === "month" ? new Date(current.getFullYear(), current.getMonth(), 1) : current);
  };

  const selectDate = (date: string) => {
    setSelected(date);
    const d = new Date(`${date}T00:00:00`);
    setCursor(viewMode === "month" ? new Date(d.getFullYear(), d.getMonth(), 1) : d);
  };

  const openNew = (date?: string) => {
    setEditing(null);
    if (date) setSelected(date);
    setModalOpen(true);
  };

  const monthLabel = cursor.toLocaleDateString(intlLocale(lang), { month: "long" });
  const yearLabel = cursor.getFullYear();
  const weekRangeLabel =
    viewMode === "week"
      ? `${format(days[0], "d MMM", { locale: dateLocale(lang) })} – ${format(days[6], "d MMM yyyy", { locale: dateLocale(lang) })}`
      : "";

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowTop =
    nowMin >= START_HOUR * 60 && nowMin <= END_HOUR * 60
      ? ((nowMin - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  const timeGridCols = viewMode === "week" ? "grid-cols-[56px_repeat(7,minmax(0,1fr))]" : "grid-cols-[60px_1fr]";
  const singleDay = viewMode === "day";
  const hasVisibleReminders = days.some(
    (day) => (remindersByDay.get(toISODate(day)) ?? []).length > 0,
  );

  return (
    <div className="animate-fade-in">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-[14px] border border-white/[0.08] bg-white/[0.03] p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
          <button
            type="button"
            onClick={() => setTab("calendar")}
            className={`flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-medium transition ${
              tab === "calendar"
                ? "bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)]"
                : "text-muted hover:bg-white/[0.06] hover:text-content"
            }`}
          >
            <CalendarDays size={14} />
            {t("calendar.title")}
          </button>
          <button
            type="button"
            onClick={() => setTab("reminders")}
            className={`flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-medium transition ${
              tab === "reminders"
                ? "bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)]"
                : "text-muted hover:bg-white/[0.06] hover:text-content"
            }`}
          >
            <BellRing size={14} />
            {t("reminders.title")}
            {activeReminders > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  tab === "reminders" ? "bg-black/15" : "bg-white/[0.08] text-muted"
                }`}
              >
                {activeReminders}
              </span>
            )}
          </button>
        </div>
        {tab === "calendar" && (
          <Button icon={<Plus size={15} />} onClick={() => openNew(selected)}>
            {t("calendar.newEvent")}
          </Button>
        )}
      </div>

      {tab === "reminders" ? (
        <RemindersPanel />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border border-accent/25 bg-gradient-to-br from-accent/25 via-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_20px_44px_-20px_rgb(var(--c-accent)/0.85)] sm:flex">
                <CalendarDays size={28} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h1 className="text-gradient text-4xl font-semibold leading-none tracking-tight first-letter:uppercase sm:text-[42px]">
                    {viewMode === "month"
                      ? monthLabel
                      : viewMode === "week"
                        ? weekRangeLabel
                        : longDay(selected)}
                  </h1>
                  {viewMode === "month" && (
                    <span className="text-xl font-light text-muted/70 sm:text-2xl">
                      {yearLabel}
                    </span>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--c-accent))]" />
                    {t(
                      summaryEvents === 1 ? "calendar.eventsCountOne" : "calendar.eventsCount",
                      { count: summaryEvents },
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                    <BellRing size={11} />
                    {t(
                      summaryReminders === 1
                        ? "calendar.remindersCountOne"
                        : "calendar.remindersCount",
                      { count: summaryReminders },
                    )}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="segmented">
                {(["month", "week", "day"] as ViewMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => switchView(mode)}
                    className={`segmented-item !px-3.5 !py-2 text-[12px] ${viewMode === mode ? "active active-accent" : ""}`}
                  >
                    {mode === "month"
                      ? t("calendar.month")
                      : mode === "week"
                        ? t("calendar.week")
                        : t("calendar.day")}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 rounded-[12px] border border-white/[0.08] bg-black/20 p-1 shadow-[inset_0_1px_2px_rgb(0_0_0/0.25)]">
                <IconButton label={t("calendar.prev")} onClick={() => changeRange(-1)}>
                  <ChevronLeft size={17} />
                </IconButton>
                <button
                  type="button"
                  onClick={goToday}
                  className="h-8 rounded-[9px] border border-white/[0.1] bg-white/[0.06] px-3 text-xs font-medium text-content shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] transition hover:border-white/[0.2] hover:bg-white/[0.11] active:scale-95"
                >
                  {t("calendar.today")}
                </button>
                <IconButton label={t("calendar.next")} onClick={() => changeRange(1)}>
                  <ChevronRight size={17} />
                </IconButton>
              </div>
            </div>
          </div>

          {viewMode === "month" ? (
            <div className="card overflow-hidden">
              <div className="grid grid-cols-7 border-b border-white/[0.07] bg-white/[0.02]">
                {dayNames.map((name, i) => (
                  <div
                    key={name}
                    className={`py-2.5 text-center text-[10px] font-bold uppercase tracking-[0.18em] ${
                      i >= 5 ? "text-muted/55" : "text-muted/80"
                    }`}
                  >
                    {name}
                  </div>
                ))}
              </div>
              <div className="grid auto-rows-[minmax(112px,auto)] grid-cols-7 sm:auto-rows-[minmax(122px,auto)]">
                {days.map((day) => {
                  const iso = toISODate(day);
                  const inMonth = day.getMonth() === cursor.getMonth();
                  const isToday = iso === today;
                  const isSelected = iso === selected;
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  const items = inMonth ? combineDay(iso) : [];
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelected(iso)}
                      onDoubleClick={() => openNew(iso)}
                      className={`group relative flex flex-col border-b border-r border-white/[0.055] p-2 text-left [&:nth-child(7n)]:border-r-0 [&:nth-last-child(-n+7)]:border-b-0 sm:p-2.5 ${
                        isToday
                          ? "bg-gradient-to-b from-accent/[0.16] via-accent/[0.045] to-transparent"
                          : isSelected
                            ? "bg-accent/[0.06]"
                            : !inMonth
                              ? "bg-black/[0.14]"
                              : isWeekend
                                ? "bg-white/[0.012]"
                                : ""
                      }`}
                    >
                      <span className="pointer-events-none absolute inset-0 bg-white/0 transition-colors duration-150 group-hover:bg-white/[0.04]" />
                      {isToday && (
                        <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-accent shadow-[0_0_12px_rgb(var(--c-accent))]" />
                      )}
                      {isSelected && (
                        <span className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_0_0_1.5px_rgb(var(--c-accent)/0.85)]" />
                      )}
                      <div className="relative z-10 mb-1.5 flex items-start justify-between gap-1">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums transition ${
                            isToday
                              ? "bg-accent accent-fg shadow-[0_6px_16px_-6px_rgb(var(--c-accent))]"
                              : isSelected
                                ? "bg-white/[0.14] text-content"
                                : inMonth
                                  ? "text-content/85 group-hover:bg-white/[0.07]"
                                  : "text-muted/45"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        {isToday ? (
                          <span className="mt-1 hidden items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-accent sm:flex">
                            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--c-accent))]" />
                            {t("calendar.today")}
                          </span>
                        ) : inMonth ? (
                          <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-muted opacity-0 transition group-hover:opacity-100">
                            <Plus size={11} />
                          </span>
                        ) : null}
                      </div>
                      {inMonth && (
                        <div className="relative z-10 flex flex-1 flex-col gap-1 overflow-hidden">
                          {items.slice(0, 3).map((item) => (
                            <div
                              key={item.key}
                              title={item.title}
                              className="flex h-[22px] shrink-0 items-center gap-1.5 overflow-hidden rounded-[6px] px-1.5 text-[11px] font-medium leading-none"
                              style={{ backgroundColor: `${item.color}22` }}
                            >
                              {item.reminder ? (
                                <BellRing size={10} className="shrink-0 text-amber-300" />
                              ) : (
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: item.color,
                                    boxShadow: `0 0 8px ${item.color}`,
                                  }}
                                />
                              )}
                              {!item.reminder && (
                                <span className="shrink-0 text-[10px] font-medium tabular-nums text-content/55">
                                  {item.time}
                                </span>
                              )}
                              <span className="truncate text-content/95">{item.title}</span>
                            </div>
                          ))}
                          {items.length > 3 && (
                            <span className="mt-auto pl-1 text-[10px] font-semibold text-muted transition group-hover:text-accent">
                              {t("calendar.moreItems", { count: items.length - 3 })}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className={`grid ${timeGridCols} border-b border-white/[0.07] bg-white/[0.02]`}>
                <div className="flex items-center justify-center border-r border-white/[0.055]">
                  <Clock size={12} className="text-muted/40" />
                </div>
                {days.map((day, i) => {
                  const iso = toISODate(day);
                  const isToday = iso === today;
                  const isSelected = iso === selected;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelected(iso)}
                      onDoubleClick={() => openNew(iso)}
                      className={`relative flex flex-col items-center gap-1 py-2.5 transition ${
                        isToday
                          ? "bg-accent/[0.08]"
                          : isSelected
                            ? "bg-white/[0.045]"
                            : "hover:bg-white/[0.035]"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                          isToday ? "text-accent" : "text-muted/70"
                        }`}
                      >
                        {singleDay
                          ? formatters.weekday.format(day).replace(".", "").toUpperCase()
                          : (dayNames[i] ?? format(day, "EEE", { locale: dateLocale(lang) }))}
                      </span>
                      <span
                        className={`flex items-center justify-center rounded-full font-semibold tabular-nums ${
                          singleDay ? "h-10 w-10 text-[15px]" : "h-8 w-8 text-[13px]"
                        } ${
                          isToday
                            ? "bg-accent accent-fg shadow-[0_6px_16px_-6px_rgb(var(--c-accent))]"
                            : isSelected
                              ? "bg-white/[0.12] text-content"
                              : "text-content/90"
                        }`}
                      >
                        {day.getDate()}
                      </span>
                      {isToday && (
                        <span className="absolute inset-x-0 bottom-0 h-[2px] bg-accent shadow-[0_0_10px_rgb(var(--c-accent))]" />
                      )}
                    </button>
                  );
                })}
              </div>
              {hasVisibleReminders && (
                <div className={`grid ${timeGridCols} border-b border-amber-400/[0.14] bg-amber-400/[0.035]`}>
                  <div className="flex items-center justify-center border-r border-white/[0.055]">
                    <BellRing size={11} className="text-amber-300/80" />
                  </div>
                  <div className={singleDay ? "" : "col-span-7 grid grid-cols-7"}>
                    {days.map((day) => {
                      const iso = toISODate(day);
                      const isToday = iso === today;
                      const list = remindersByDay.get(iso) ?? [];
                      return (
                        <div
                          key={iso}
                          className={`min-h-[32px] space-y-1 border-r border-white/[0.055] px-1 py-1 last:border-r-0 ${
                            isToday ? "bg-accent/[0.03]" : ""
                          }`}
                        >
                          {list.map((reminder) => (
                            <button
                              key={reminder.id}
                              type="button"
                              title={`${reminder.datetime.slice(11, 16)} ${reminder.title}`}
                              onClick={() => {
                                setSelected(iso);
                                setTab("reminders");
                              }}
                              className="flex w-full items-center gap-1 rounded-[6px] border border-amber-400/25 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100 transition hover:border-amber-400/50 hover:bg-amber-400/25"
                            >
                              <BellRing size={9} className="shrink-0 text-amber-300" />
                              {singleDay && (
                                <span className="shrink-0 tabular-nums text-amber-200/75">
                                  {reminder.datetime.slice(11, 16)}
                                </span>
                              )}
                              <span className="truncate">{reminder.title}</span>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              <div
                ref={gridScrollRef}
                className="relative max-h-[560px] overflow-y-auto overscroll-contain"
              >
                <div className="relative flex" style={{ height: TOTAL_HEIGHT }}>
                  <div
                    className={`relative shrink-0 border-r border-white/[0.055] ${
                      singleDay ? "w-[60px]" : "w-[56px]"
                    }`}
                  >
                    {HOURS.map((h) => (
                      <span
                        key={h}
                        className="absolute right-2 text-[10px] font-medium tabular-nums text-muted/55"
                        style={{ top: (h - START_HOUR) * HOUR_HEIGHT + 2 }}
                      >
                        {String(h).padStart(2, "0")}:00
                      </span>
                    ))}
                  </div>
                  <div className={`relative grid flex-1 ${singleDay ? "grid-cols-1" : "grid-cols-7"}`}>
                    {days.map((day, i) => {
                      const iso = toISODate(day);
                      const isToday = iso === today;
                      const isSelected = iso === selected;
                      const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                      const laid = layoutEvents(eventsByDay.get(iso) ?? []);
                      return (
                        <div
                          key={iso}
                          onClick={() => setSelected(iso)}
                          onDoubleClick={() => openNew(iso)}
                          className={`relative cursor-pointer border-r border-white/[0.055] last:border-r-0 ${
                            isToday
                              ? "bg-accent/[0.035]"
                              : isSelected
                                ? "bg-white/[0.03]"
                                : isWeekend
                                  ? "bg-white/[0.012]"
                                  : ""
                          }`}
                        >
                          {HALF_HOURS.map((half) => (
                            <div
                              key={half}
                              style={{ height: HOUR_HEIGHT / 2 }}
                              className={
                                half % 2 === 0
                                  ? "border-b border-white/[0.055]"
                                  : "border-b border-dashed border-white/[0.022]"
                              }
                            />
                          ))}
                          {laid.map(({ event, top, height, left, width }) => (
                            <button
                              key={event.id}
                              type="button"
                              title={event.title}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditing(event);
                                setModalOpen(true);
                              }}
                              className={`absolute z-10 overflow-hidden rounded-[9px] border-l-[3px] text-left shadow-[0_8px_20px_-14px_rgb(0_0_0/0.85)] transition hover:z-20 hover:brightness-125 ${
                                singleDay ? "px-3 py-1.5" : "px-2 py-1"
                              }`}
                              style={{
                                top,
                                height,
                                left,
                                width,
                                backgroundColor: `${event.color}26`,
                                borderLeftColor: event.color,
                              }}
                            >
                              <p
                                className={`truncate font-semibold leading-tight text-content ${
                                  singleDay ? "text-[13px]" : "text-[11px]"
                                }`}
                              >
                                {event.title}
                              </p>
                              {height >= 34 && (
                                <p
                                  className={`mt-0.5 truncate font-medium tabular-nums text-content/55 ${
                                    singleDay ? "text-[11px]" : "text-[10px]"
                                  }`}
                                >
                                  {event.startTime}
                                  {event.endTime ? ` – ${event.endTime}` : ""}
                                </p>
                              )}
                              {singleDay && height >= 60 && event.description && (
                                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-content/60">
                                  {event.description}
                                </p>
                              )}
                            </button>
                          ))}
                          {isToday && nowTop !== null && (
                            <div
                              className="pointer-events-none absolute inset-x-0 z-40 flex items-center"
                              style={{ top: nowTop }}
                            >
                              <span className="-ml-[4px] h-2 w-2 rounded-full bg-accent shadow-[0_0_8px_rgb(var(--c-accent))]" />
                              <span className="h-px flex-1 bg-accent/80" />
                            </div>
                          )}
                          {i === 0 && singleDay && laid.length === 0 && (
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                              <p className="text-xs text-muted/35">{t("calendar.noEvents")}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="card flex flex-col p-4 sm:p-5">
              <div className="mb-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
                    <CalendarDays size={13} className="text-accent" />
                    {t("calendar.agenda")}
                  </p>
                  <p className="mt-1 truncate text-lg font-semibold tracking-tight first-letter:uppercase">
                    {longDay(selected)}
                  </p>
                </div>
                <IconButton label={t("calendar.newEvent")} onClick={() => openNew(selected)}>
                  <Plus size={16} />
                </IconButton>
              </div>
              {selectedItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-[16px] border border-dashed border-white/[0.09] py-7 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
                    <CalendarDays size={18} />
                  </div>
                  <p className="text-sm font-medium">{t("calendar.noEvents")}</p>
                  <p className="mt-1 text-xs text-muted">{t("calendar.noEventsHint")}</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {selectedItems.map((item) =>
                    item.reminder ? (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTab("reminders")}
                        className="flex w-full items-center gap-3 rounded-[13px] border border-amber-400/20 bg-amber-400/[0.06] p-2.5 text-left transition hover:border-amber-400/40 hover:bg-amber-400/[0.12]"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-amber-400/15 text-amber-300">
                          <BellRing size={14} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium">{item.title}</p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                            {item.time}
                            {item.reminderItem && item.reminderItem.repeat !== "none"
                              ? ` · ${t(REPEAT_LABEL[item.reminderItem.repeat])}`
                              : ""}
                          </p>
                        </div>
                      </button>
                    ) : item.event ? (
                      <div
                        key={item.key}
                        className="group flex items-center gap-3 rounded-[13px] border border-white/[0.06] bg-white/[0.035] p-2.5 transition hover:border-white/[0.15] hover:bg-white/[0.055]"
                      >
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                          style={{ backgroundColor: `${item.color}22` }}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: item.color,
                              boxShadow: `0 0 10px ${item.color}`,
                            }}
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium">{item.title}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] tabular-nums text-muted">
                            <Clock size={11} />
                            {item.time}
                            {item.endTime ? ` – ${item.endTime}` : ""}
                          </p>
                          {item.event.description && (
                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                              {item.event.description}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                          <IconButton
                            label={t("common.edit")}
                            onClick={() => {
                              if (item.event) {
                                setEditing(item.event);
                                setModalOpen(true);
                              }
                            }}
                          >
                            <Pencil size={13} />
                          </IconButton>
                          <IconButton
                            label={t("common.delete")}
                            onClick={() => item.event && setDeleting(item.event)}
                          >
                            <Trash2 size={13} />
                          </IconButton>
                        </div>
                      </div>
                    ) : null,
                  )}
                </div>
              )}
            </div>

            <div className="card flex flex-col p-4 sm:p-5">
              <div className="mb-3.5 flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
                    <Clock size={13} className="text-accent" />
                    {t("calendar.upcoming")}
                  </p>
                  <p className="mt-1 text-lg font-semibold tracking-tight">
                    {t("calendar.upcomingRange")}
                  </p>
                </div>
              </div>
              {upcoming.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-[16px] border border-dashed border-white/[0.09] py-7 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
                    <Clock size={18} />
                  </div>
                  <p className="max-w-xs text-xs text-muted">{t("calendar.noEventsHint")}</p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  {upcoming.map((item) => {
                    const d = new Date(`${item.date}T00:00:00`);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => selectDate(item.date)}
                        className="group flex w-full items-center gap-3 rounded-[12px] border border-transparent px-2 py-1.5 text-left transition hover:border-white/[0.08] hover:bg-white/[0.05]"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-[11px] border"
                          style={{
                            backgroundColor: `${item.color}1a`,
                            borderColor: `${item.color}40`,
                            color: item.color,
                          }}
                        >
                          <span className="text-[8px] font-bold uppercase leading-none tracking-wide opacity-80">
                            {formatters.weekday
                              .format(d)
                              .replace(".", "")
                              .slice(0, 3)}
                          </span>
                          <span className="mt-0.5 text-[14px] font-semibold leading-none">
                            {d.getDate()}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            {item.reminder && (
                              <BellRing size={11} className="shrink-0 text-amber-400" />
                            )}
                            <span className="truncate text-[13px] font-medium">
                              {item.title}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-[11px] tabular-nums text-muted">
                            {shortDay(item.date)} · {item.time}
                          </span>
                        </span>
                        {item.reminder && (
                          <span className="shrink-0 rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300">
                            {t("reminders.reminderTitle")}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <EventModal
        open={modalOpen}
        event={editing}
        defaultDate={selected}
        onClose={() => setModalOpen(false)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t("common.deleteConfirmTitle")}
        text={deleting?.title ?? ""}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void useCalendarStore.getState().remove(deleting.id);
        }}
      />
    </div>
  );
}

function EventModal({
  open,
  event,
  defaultDate,
  onClose,
}: {
  open: boolean;
  event: CalendarEvent | null;
  defaultDate: string;
  onClose: () => void;
}) {
  const t = useT();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [color, setColor] = useState(EVENT_COLORS[0]);
  const [recurrence, setRecurrence] = useState<EventRecurrence>("none");

  useEffect(() => {
    if (!open) return;
    if (event) {
      setTitle(event.title);
      setDescription(event.description);
      setDate(event.date);
      setStartTime(event.startTime);
      setEndTime(event.endTime);
      setColor(event.color);
      setRecurrence(event.recurrence ?? "none");
    } else {
      setTitle("");
      setDescription("");
      setDate(defaultDate);
      setStartTime("09:00");
      setEndTime("10:00");
      setColor(EVENT_COLORS[Math.floor(Math.random() * EVENT_COLORS.length)]);
      setRecurrence("none");
    }
  }, [open, event, defaultDate]);

  const save = async () => {
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      description: description.trim(),
      date,
      startTime,
      endTime,
      color,
      recurrence,
    };
    if (event) {
      await updateEvent(event.id, payload);
    } else {
      await createEvent(payload);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={event ? t("calendar.editEvent") : t("calendar.newEvent")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={!title.trim()}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">{t("calendar.eventTitle")}</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("calendar.eventTitlePlaceholder")}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("calendar.eventDescription")}</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="input resize-none"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label">{t("common.date")}</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">{t("calendar.startTime")}</label>
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">{t("calendar.endTime")}</label>
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="input" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label">{t("calendar.recurrence")}</label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as EventRecurrence)}
              className="input"
            >
              <option value="none">{t("calendar.recurrenceNone")}</option>
              <option value="daily">{t("calendar.recurrenceDaily")}</option>
              <option value="weekly">{t("calendar.recurrenceWeekly")}</option>
              <option value="monthly">{t("calendar.recurrenceMonthly")}</option>
              <option value="yearly">{t("calendar.recurrenceYearly")}</option>
            </select>
          </div>
          <div>
            <label className="label">{t("common.color")}</label>
            <ColorPicker value={color} colors={EVENT_COLORS} onChange={setColor} />
          </div>
        </div>
      </div>
    </Modal>
  );
}
