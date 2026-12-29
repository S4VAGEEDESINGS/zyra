import { useEffect, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Trash2,
  Clock,
  Pencil,
  Repeat,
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
  PageHeader,
} from "../components/ui";
import { RemindersPanel } from "./RemindersView";

type MainTab = "calendar" | "reminders";
type ViewMode = "month" | "week" | "day";

const REMINDER_COLOR = "#f59e0b";

const REPEAT_LABEL: Record<Reminder["repeat"], TKey> = {
  none: "reminders.repeatNone",
  daily: "reminders.repeatDaily",
  weekly: "reminders.repeatWeekly",
  monthly: "reminders.repeatMonthly",
};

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

  const today = todayISO();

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
      .slice(0, 8);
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
    const now = new Date();
    setSelected(today);
    setCursor(viewMode === "month" ? new Date(now.getFullYear(), now.getMonth(), 1) : now);
  };

  const selectDate = (date: string) => {
    setSelected(date);
    const d = new Date(`${date}T00:00:00`);
    setCursor(viewMode === "month" ? new Date(d.getFullYear(), d.getMonth(), 1) : d);
  };

  const monthLabel = cursor.toLocaleDateString(intlLocale(lang), { month: "long" });
  const yearLabel = cursor.getFullYear();
  const weekRangeLabel =
    viewMode === "week"
      ? `${format(days[0], "d MMM", { locale: dateLocale(lang) })} – ${format(days[6], "d MMM yyyy", { locale: dateLocale(lang) })}`
      : "";

  const openNew = (date?: string) => {
    setEditing(null);
    if (date) setSelected(date);
    setModalOpen(true);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<CalendarDays size={20} />}
        title={t("calendar.title")}
        subtitle={t("calendar.subtitle")}
        actions={
          tab === "calendar" ? (
            <Button icon={<Plus size={16} />} onClick={() => openNew(selected)}>
              {t("calendar.newEvent")}
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-[16px] border border-white/[0.08] bg-white/[0.03] p-1.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
          <button
            type="button"
            onClick={() => setTab("calendar")}
            className={`flex items-center gap-2 rounded-[11px] px-4 py-2.5 text-[13px] font-medium transition ${
              tab === "calendar"
                ? "bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)]"
                : "text-muted hover:bg-white/[0.06] hover:text-content"
            }`}
          >
            <CalendarDays size={15} />
            {t("calendar.title")}
          </button>
          <button
            type="button"
            onClick={() => setTab("reminders")}
            className={`flex items-center gap-2 rounded-[11px] px-4 py-2.5 text-[13px] font-medium transition ${
              tab === "reminders"
                ? "bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)]"
                : "text-muted hover:bg-white/[0.06] hover:text-content"
            }`}
          >
            <BellRing size={15} />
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
      </div>

      {tab === "reminders" ? (
        <RemindersPanel />
      ) : (
        <div className="space-y-4">
          <div className="card relative overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-accent/15 blur-3xl"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -left-20 top-10 h-56 w-56 rounded-full bg-white/[0.035] blur-3xl"
            />

            <div className="relative border-b border-white/[0.07] px-5 pb-5 pt-5 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-[18px] border border-accent/25 bg-accent/10 text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_16px_36px_-18px_rgb(var(--c-accent)/0.8)] sm:flex">
                    <CalendarDays size={25} />
                  </div>
                  <div className="min-w-0">
                    {viewMode === "month" ? (
                      <div className="flex items-baseline gap-2.5">
                        <h2 className="text-gradient text-3xl font-semibold leading-none tracking-tight first-letter:uppercase sm:text-4xl">
                          {monthLabel}
                        </h2>
                        <span className="text-lg font-medium text-muted/80 sm:text-xl">
                          {yearLabel}
                        </span>
                      </div>
                    ) : (
                      <h2 className="text-gradient truncate text-2xl font-semibold leading-tight tracking-tight first-letter:uppercase sm:text-3xl">
                        {viewMode === "week" ? weekRangeLabel : longDay(selected)}
                      </h2>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                        <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--c-accent))]" />
                        {t(
                          summaryEvents === 1
                            ? "calendar.eventsCountOne"
                            : "calendar.eventsCount",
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
            </div>

            <div className="relative p-4 sm:p-5">
              {viewMode === "day" ? (
                <div className="space-y-2.5">
                  {selectedItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-white/[0.1] py-16 text-center">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/[0.1] bg-white/[0.05] text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_14px_34px_-16px_rgb(var(--c-accent)/0.65)]">
                        <CalendarDays size={23} />
                      </div>
                      <p className="text-[15px] font-medium">{t("calendar.noEvents")}</p>
                      <p className="mt-1 max-w-xs text-xs text-muted">
                        {t("calendar.noEventsHint")}
                      </p>
                      <Button
                        className="mt-4"
                        icon={<Plus size={15} />}
                        onClick={() => openNew(selected)}
                      >
                        {t("calendar.newEvent")}
                      </Button>
                    </div>
                  ) : (
                    <>
                      {selectedItems.map((item) =>
                        item.reminder && item.reminderItem ? (
                          <div
                            key={item.key}
                            className="relative flex items-start gap-3 overflow-hidden rounded-[18px] border border-amber-400/20 bg-gradient-to-b from-amber-400/[0.09] to-amber-400/[0.02] p-4"
                          >
                            <span
                              aria-hidden
                              className="absolute inset-y-0 left-0 w-1 bg-amber-400/80"
                            />
                            <span className="ml-1 flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-[12px] border border-amber-400/20 bg-amber-400/10 text-amber-300">
                              <BellRing size={15} />
                              <span className="mt-1 text-[11px] font-semibold tabular-nums leading-none">
                                {item.time}
                              </span>
                            </span>
                            <div className="min-w-0 flex-1 pt-0.5">
                              <p className="text-[15px] font-semibold tracking-tight">
                                {item.title}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span className="chip border-amber-400/20 bg-amber-400/10 text-amber-300">
                                  {t("reminders.reminderTitle")}
                                </span>
                                {item.reminderItem.repeat !== "none" && (
                                  <span className="chip">
                                    <Repeat size={10} />
                                    {t(REPEAT_LABEL[item.reminderItem.repeat])}
                                  </span>
                                )}
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              className="!px-3 !py-1.5 text-[11px]"
                              onClick={() => setTab("reminders")}
                            >
                              {t("common.edit")}
                            </Button>
                          </div>
                        ) : item.event ? (
                          <div
                            key={item.key}
                            className="group relative flex items-start gap-3 overflow-hidden rounded-[18px] border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-white/[0.02] p-4 transition hover:border-white/[0.18] hover:from-white/[0.075] hover:to-white/[0.03]"
                          >
                            <span
                              aria-hidden
                              className="absolute inset-y-0 left-0 w-1"
                              style={{
                                backgroundColor: item.color,
                                boxShadow: `0 0 18px ${item.color}`,
                              }}
                            />
                            <span className="ml-1 flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-[12px] border border-white/[0.07] bg-black/15">
                              <span
                                className="text-[13px] font-semibold tabular-nums leading-none"
                                style={{ color: item.color }}
                              >
                                {item.event.startTime}
                              </span>
                              {item.event.endTime && (
                                <span className="mt-1 text-[10px] tabular-nums leading-none text-muted/80">
                                  {item.event.endTime}
                                </span>
                              )}
                            </span>
                            <div className="min-w-0 flex-1 pt-0.5">
                              <p className="text-[15px] font-semibold tracking-tight">
                                {item.event.title}
                              </p>
                              {item.event.description && (
                                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                                  {item.event.description}
                                </p>
                              )}
                              {item.event.recurrence && item.event.recurrence !== "none" && (
                                <span className="chip mt-2">
                                  <Repeat size={10} />
                                  {t(
                                    item.event.recurrence === "daily"
                                      ? "calendar.recurrenceDaily"
                                      : item.event.recurrence === "weekly"
                                        ? "calendar.recurrenceWeekly"
                                        : item.event.recurrence === "monthly"
                                          ? "calendar.recurrenceMonthly"
                                          : "calendar.recurrenceYearly",
                                  )}
                                </span>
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
                                <Pencil size={14} />
                              </IconButton>
                              <IconButton
                                label={t("common.delete")}
                                onClick={() => item.event && setDeleting(item.event)}
                              >
                                <Trash2 size={14} />
                              </IconButton>
                            </div>
                          </div>
                        ) : null,
                      )}
                      <button
                        type="button"
                        onClick={() => openNew(selected)}
                        className="flex w-full items-center justify-center gap-2 rounded-[16px] border border-dashed border-white/[0.12] py-3.5 text-xs font-medium text-muted transition hover:border-accent/45 hover:bg-accent/[0.04] hover:text-content"
                      >
                        <Plus size={14} />
                        {t("calendar.newEvent")}
                      </button>
                    </>
                  )}
                </div>
              ) : viewMode === "week" ? (
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {days.map((day, i) => {
                    const iso = toISODate(day);
                    const isToday = iso === today;
                    const isSelected = iso === selected;
                    const items = combineDay(iso);
                    return (
                      <div
                        key={iso}
                        onClick={() => setSelected(iso)}
                        onDoubleClick={() => openNew(iso)}
                        className={`group flex min-h-[340px] min-w-0 cursor-pointer flex-col rounded-[16px] border p-2 transition sm:min-w-[110px] sm:p-2.5 ${
                          isToday
                            ? "border-accent/45 bg-gradient-to-b from-accent/[0.13] to-accent/[0.025] shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_18px_40px_-28px_rgb(var(--c-accent)/0.65)]"
                            : isSelected
                              ? "border-accent/50 bg-accent/[0.05] ring-1 ring-accent/25"
                              : "border-white/[0.06] bg-gradient-to-b from-white/[0.035] to-white/[0.012] hover:border-white/[0.15] hover:from-white/[0.065] hover:to-white/[0.025]"
                        }`}
                      >
                        <div className="mb-3 flex flex-col items-center gap-1.5">
                          <p
                            className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                              isToday ? "text-accent" : "text-muted/75"
                            }`}
                          >
                            {dayNames[i] ?? format(day, "EEE", { locale: dateLocale(lang) })}
                          </p>
                          <span
                            className={`flex h-10 w-10 items-center justify-center rounded-full text-[15px] font-semibold ${
                              isToday
                                ? "bg-accent accent-fg shadow-[0_8px_20px_-8px_rgb(var(--c-accent))]"
                                : "text-content"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          {isToday && (
                            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent">
                              {t("calendar.today")}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-1 flex-col gap-1.5">
                          {items.length === 0 ? (
                            <div className="flex flex-1 items-center justify-center">
                              <span className="text-[11px] text-muted/35">—</span>
                            </div>
                          ) : (
                            items.map((item) =>
                              item.reminder ? (
                                <button
                                  key={item.key}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelected(iso);
                                    setTab("reminders");
                                  }}
                                  className="w-full rounded-[10px] border border-amber-400/25 bg-amber-400/[0.09] px-2 py-1.5 text-left transition hover:bg-amber-400/[0.16]"
                                >
                                  <p className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-amber-300">
                                    <BellRing size={11} className="shrink-0" />
                                    <span className="truncate">{item.title}</span>
                                  </p>
                                  <p className="mt-0.5 text-[10px] tabular-nums text-muted">
                                    {item.time}
                                  </p>
                                </button>
                              ) : (
                                <button
                                  key={item.key}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (item.event) {
                                      setEditing(item.event);
                                      setModalOpen(true);
                                    }
                                  }}
                                  className="w-full rounded-[10px] border-l-[3px] px-2 py-1.5 text-left transition hover:brightness-125"
                                  style={{
                                    backgroundColor: `${item.color}20`,
                                    borderLeftColor: item.color,
                                  }}
                                >
                                  <p
                                    className="truncate text-[11px] font-semibold"
                                    style={{ color: item.color }}
                                  >
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 text-[10px] tabular-nums text-muted">
                                    {item.time}
                                    {item.endTime ? ` – ${item.endTime}` : ""}
                                  </p>
                                </button>
                              ),
                            )
                          )}
                          <span className="mt-auto hidden items-center justify-center gap-1 rounded-[9px] border border-dashed border-white/[0.1] py-1.5 text-[10px] text-muted/60 opacity-0 transition group-hover:opacity-100 sm:flex">
                            <Plus size={10} />
                            {t("calendar.newEvent")}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <div className="mb-2 grid grid-cols-7 gap-1.5 sm:gap-2">
                    {dayNames.map((name) => (
                      <div
                        key={name}
                        className="rounded-[10px] border border-white/[0.045] bg-white/[0.025] py-2 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/80"
                      >
                        {name}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    {days.map((day) => {
                      const iso = toISODate(day);
                      const inMonth = day.getMonth() === cursor.getMonth();
                      const isToday = iso === today;
                      const isSelected = iso === selected;
                      const items = combineDay(iso);
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => setSelected(iso)}
                          onDoubleClick={() => openNew(iso)}
                          className={`group relative flex min-h-[108px] flex-col rounded-[16px] border p-2 text-left transition-all duration-200 sm:min-h-[124px] sm:p-2.5 ${
                            isSelected
                              ? "border-accent/60 bg-accent/[0.07] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.35),0_20px_40px_-26px_rgb(var(--c-accent)/0.75)]"
                              : isToday
                                ? "border-accent/35 bg-gradient-to-b from-accent/[0.11] to-accent/[0.025] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] hover:from-accent/[0.15]"
                                : inMonth
                                  ? "border-white/[0.06] bg-gradient-to-b from-white/[0.04] to-white/[0.015] hover:border-white/[0.16] hover:from-white/[0.075] hover:to-white/[0.03]"
                                  : "border-white/[0.035] bg-transparent opacity-50 hover:border-white/[0.1] hover:bg-white/[0.02] hover:opacity-80"
                          }`}
                        >
                          <div className="mb-1.5 flex items-start justify-between gap-1">
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-semibold transition sm:h-8 sm:w-8 sm:text-[13px] ${
                                isToday
                                  ? "bg-accent accent-fg shadow-[0_8px_18px_-8px_rgb(var(--c-accent))]"
                                  : isSelected
                                    ? "bg-white/[0.12] text-content"
                                    : inMonth
                                      ? "text-content/90 group-hover:bg-white/[0.07]"
                                      : "text-muted/70"
                              }`}
                            >
                              {day.getDate()}
                            </span>
                            {isToday ? (
                              <span className="mt-1 hidden rounded-full bg-accent/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-accent sm:inline-flex">
                                {t("calendar.today")}
                              </span>
                            ) : (
                              <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.07] text-muted opacity-0 transition group-hover:opacity-100">
                                <Plus size={11} />
                              </span>
                            )}
                          </div>
                          <div className="flex flex-1 flex-col gap-1 overflow-hidden">
                            {items.slice(0, 3).map((item) => (
                              <div
                                key={item.key}
                                className="flex items-center gap-1.5 overflow-hidden rounded-[8px] border-l-[3px] px-1.5 py-1 text-[10px] font-semibold leading-none sm:text-[11px]"
                                style={{
                                  backgroundColor: `${item.color}20`,
                                  borderLeftColor: item.color,
                                  color: item.color,
                                }}
                              >
                                {item.reminder ? (
                                  <BellRing size={10} className="shrink-0" />
                                ) : (
                                  <span className="shrink-0 tabular-nums font-medium opacity-75">
                                    {item.time}
                                  </span>
                                )}
                                <span className="truncate">{item.title}</span>
                              </div>
                            ))}
                            {items.length > 3 && (
                              <span className="mt-auto inline-flex w-fit items-center rounded-[7px] bg-white/[0.055] px-1.5 py-1 text-[10px] font-semibold leading-none text-muted transition group-hover:bg-white/[0.09] group-hover:text-content">
                                {t("calendar.moreItems", { count: items.length - 3 })}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="card flex flex-col p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
                    <CalendarDays size={13} className="text-accent" />
                    {t("calendar.agenda")}
                  </p>
                  <p className="mt-1 truncate text-lg font-semibold tracking-tight first-letter:uppercase">
                    {longDay(selected)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  icon={<Plus size={14} />}
                  className="!px-3 !py-1.5 text-xs"
                  onClick={() => openNew(selected)}
                >
                  {t("calendar.newEvent")}
                </Button>
              </div>
              {selectedItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-[16px] border border-dashed border-white/[0.09] py-8 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
                    <CalendarDays size={18} />
                  </div>
                  <p className="text-sm font-medium">{t("calendar.noEvents")}</p>
                  <p className="mt-1 text-xs text-muted">{t("calendar.noEventsHint")}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedItems.map((item) =>
                    item.reminder ? (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTab("reminders")}
                        className="flex w-full items-start gap-3 rounded-[14px] border border-amber-400/20 bg-amber-400/[0.06] p-3 text-left transition hover:border-amber-400/40 hover:bg-amber-400/[0.13]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-amber-400/15 text-amber-300">
                          <BellRing size={15} />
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
                        className="group flex items-start gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.035] p-3 transition hover:border-white/[0.15] hover:bg-white/[0.055]"
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                          style={{ backgroundColor: `${item.color}22` }}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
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

            <div className="card flex flex-col p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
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
                <div className="flex flex-1 flex-col items-center justify-center rounded-[16px] border border-dashed border-white/[0.09] py-8 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
                    <Clock size={18} />
                  </div>
                  <p className="max-w-xs text-xs text-muted">{t("calendar.noEventsHint")}</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {upcoming.map((item) => {
                    const d = new Date(`${item.date}T00:00:00`);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => selectDate(item.date)}
                        className="group flex w-full items-center gap-3 rounded-[13px] border border-transparent px-2 py-1.5 text-left transition hover:border-white/[0.08] hover:bg-white/[0.05]"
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
        </div>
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
