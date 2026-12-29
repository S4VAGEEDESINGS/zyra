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
  formatDayLabel,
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
  const days = useMemo(
    () =>
      viewMode === "week"
        ? weekDays(cursor)
        : viewMode === "day"
          ? [new Date(`${selected}T00:00:00`)]
          : monthMatrix(cursor.getFullYear(), cursor.getMonth()),
    [cursor, viewMode, selected],
  );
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

  const headerLabel =
    viewMode === "week"
      ? `${format(days[0], "d MMM")} – ${format(days[6], "d MMM yyyy")}`
      : viewMode === "day"
        ? formatDayLabel(selected, lang)
        : cursor.toLocaleDateString(intlLocale(lang), { month: "long", year: "numeric" });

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

      <div className="mb-5 flex w-fit items-center gap-1 rounded-[14px] border border-white/[0.07] bg-white/[0.03] p-1">
        <button
          type="button"
          onClick={() => setTab("calendar")}
          className={`flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-medium transition ${
            tab === "calendar"
              ? "bg-accent accent-fg shadow-[0_6px_18px_-8px_rgb(var(--c-accent))]"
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
              ? "bg-accent accent-fg shadow-[0_6px_18px_-8px_rgb(var(--c-accent))]"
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

      {tab === "reminders" ? (
        <RemindersPanel />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_336px]">
          <div className="card relative overflow-hidden p-5">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl"
            />
            <div className="relative">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent/80">
                    {t("calendar.title")}
                  </p>
                  <h2 className="text-gradient mt-1 text-2xl font-semibold capitalize tracking-tight sm:text-[28px]">
                    {headerLabel}
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {t("calendar.summary", {
                      events: summaryEvents,
                      reminders: summaryReminders,
                    })}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="segmented">
                    {(["month", "week", "day"] as ViewMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => switchView(mode)}
                        className={`segmented-item ${viewMode === mode ? "active active-accent" : ""}`}
                      >
                        {mode === "month"
                          ? t("calendar.month")
                          : mode === "week"
                            ? t("calendar.week")
                            : t("calendar.day")}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-0.5 rounded-[12px] border border-white/[0.07] bg-white/[0.03] p-0.5">
                    <IconButton label={t("calendar.prev")} onClick={() => changeRange(-1)}>
                      <ChevronLeft size={17} />
                    </IconButton>
                    <button
                      type="button"
                      onClick={goToday}
                      className="rounded-[9px] px-2.5 py-1.5 text-xs font-medium text-muted transition hover:bg-white/[0.07] hover:text-content"
                    >
                      {t("calendar.today")}
                    </button>
                    <IconButton label={t("calendar.next")} onClick={() => changeRange(1)}>
                      <ChevronRight size={17} />
                    </IconButton>
                  </div>
                </div>
              </div>

              {viewMode === "day" ? (
                <div className="space-y-2">
                  {selectedItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-[18px] border border-dashed border-white/[0.1] py-14 text-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[16px] border border-white/[0.1] bg-white/[0.05] text-accent">
                        <CalendarDays size={20} />
                      </div>
                      <p className="text-sm font-medium">{t("calendar.noEvents")}</p>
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
                    selectedItems.map((item) =>
                      item.reminder && item.reminderItem ? (
                        <div
                          key={item.key}
                          className="flex items-start gap-3 rounded-[16px] border border-amber-400/20 bg-amber-400/[0.05] p-4"
                        >
                          <span className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-[11px] bg-amber-400/10 text-amber-300">
                            <BellRing size={13} />
                            <span className="mt-0.5 text-[10px] font-semibold tabular-nums">
                              {item.time}
                            </span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{item.title}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                              <span>{t("reminders.reminderTitle")}</span>
                              {item.reminderItem.repeat !== "none" && (
                                <span className="chip">
                                  <Repeat size={10} />
                                  {t(REPEAT_LABEL[item.reminderItem.repeat])}
                                </span>
                              )}
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            className="!px-2.5 !py-1.5 text-[11px]"
                            onClick={() => setTab("reminders")}
                          >
                            {t("common.edit")}
                          </Button>
                        </div>
                      ) : item.event ? (
                        <div
                          key={item.key}
                          className="group flex items-start gap-3 rounded-[16px] border border-white/[0.08] bg-white/[0.03] p-4 transition hover:border-white/[0.16]"
                        >
                          <span
                            className="mt-1 h-3 w-3 shrink-0 rounded-full"
                            style={{
                              backgroundColor: item.color,
                              boxShadow: `0 0 10px ${item.color}`,
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{item.title}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted tabular-nums">
                              <Clock size={12} />
                              {item.event.startTime}
                              {item.event.endTime ? ` – ${item.event.endTime}` : ""}
                            </p>
                            {item.event.description && (
                              <p className="mt-1.5 text-xs leading-relaxed text-muted">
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
                    )
                  )}
                </div>
              ) : viewMode === "week" ? (
                <div className="grid grid-cols-7 gap-2">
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
                        className={`flex min-h-[320px] min-w-[104px] cursor-pointer flex-col rounded-[16px] border p-2 transition ${
                          isToday
                            ? "border-accent/35 bg-accent/[0.055]"
                            : isSelected
                              ? "border-accent/45 bg-accent/[0.04]"
                              : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.13] hover:bg-white/[0.045]"
                        }`}
                      >
                        <div className="mb-3 text-center">
                          <p
                            className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${
                              isToday ? "text-accent" : "text-muted/80"
                            }`}
                          >
                            {dayNames[i] ?? format(day, "EEE")}
                          </p>
                          <span
                            className={`mx-auto mt-1.5 flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold ${
                              isToday
                                ? "bg-accent accent-fg shadow-[0_6px_16px_-6px_rgb(var(--c-accent))]"
                                : "text-content"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                        </div>
                        <div className="flex-1 space-y-1.5">
                          {items.length === 0 ? (
                            <p className="pt-6 text-center text-[10px] text-muted/45">—</p>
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
                                  className="w-full rounded-[10px] border border-amber-400/25 bg-amber-400/[0.08] px-2 py-1.5 text-left transition hover:bg-amber-400/[0.15]"
                                >
                                  <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-amber-300">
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
                                  className="w-full rounded-[10px] border-l-2 px-2 py-1.5 text-left transition hover:brightness-125"
                                  style={{
                                    backgroundColor: `${item.color}1c`,
                                    borderLeftColor: item.color,
                                  }}
                                >
                                  <p
                                    className="truncate text-[11px] font-medium"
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
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <div className="mb-1.5 grid grid-cols-7 gap-1.5">
                    {dayNames.map((name) => (
                      <div
                        key={name}
                        className="py-1 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/75"
                      >
                        {name}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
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
                          className={`group relative flex min-h-[116px] flex-col rounded-[14px] border p-2 text-left transition-all ${
                            isSelected
                              ? "border-accent/50 bg-accent/[0.06] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.25)]"
                              : isToday
                                ? "border-accent/25 bg-accent/[0.03] hover:bg-accent/[0.06]"
                                : "border-white/[0.05] bg-white/[0.018] hover:border-white/[0.12] hover:bg-white/[0.05]"
                          } ${inMonth ? "" : "opacity-35 hover:opacity-70"}`}
                        >
                          <div className="mb-1.5 flex items-center justify-between">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium transition ${
                                isToday
                                  ? "bg-accent accent-fg font-semibold shadow-[0_4px_12px_-4px_rgb(var(--c-accent))]"
                                  : isSelected
                                    ? "bg-white/[0.1] text-content"
                                    : "text-content/90"
                              }`}
                            >
                              {day.getDate()}
                            </span>
                            {isToday && (
                              <span className="text-[9px] font-semibold uppercase tracking-wider text-accent">
                                {t("calendar.today")}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 space-y-1 overflow-hidden">
                            {items.slice(0, 3).map((item) => (
                              <div
                                key={item.key}
                                className="flex items-center gap-1.5 truncate rounded-[7px] border-l-2 px-1.5 py-[3px] text-[10px] font-medium leading-tight"
                                style={{
                                  backgroundColor: `${item.color}1c`,
                                  borderLeftColor: item.color,
                                  color: item.color,
                                }}
                              >
                                {item.reminder ? (
                                  <BellRing size={9} className="shrink-0" />
                                ) : (
                                  <span className="shrink-0 tabular-nums opacity-80">
                                    {item.time}
                                  </span>
                                )}
                                <span className="truncate">{item.title}</span>
                              </div>
                            ))}
                            {items.length > 3 && (
                              <p className="px-1.5 text-[10px] font-medium text-muted">
                                +{items.length - 3}
                              </p>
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

          <div className="space-y-4">
            <div className="card p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted/70">
                    {t("calendar.agenda")}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold capitalize">
                    {formatDayLabel(selected, lang)}
                  </p>
                </div>
                <IconButton label={t("calendar.newEvent")} onClick={() => openNew(selected)}>
                  <Plus size={16} />
                </IconButton>
              </div>
              {selectedItems.length === 0 ? (
                <p className="rounded-[12px] border border-dashed border-white/[0.08] py-5 text-center text-xs text-muted">
                  {t("calendar.noEvents")}
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedItems.map((item) =>
                    item.reminder ? (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTab("reminders")}
                        className="flex w-full items-start gap-2.5 rounded-[12px] border border-amber-400/20 bg-amber-400/[0.06] p-2.5 text-left transition hover:bg-amber-400/[0.12]"
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-amber-400/15 text-amber-300">
                          <BellRing size={13} />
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
                        className="group flex items-start gap-2.5 rounded-[12px] border border-white/[0.06] bg-white/[0.04] p-2.5 transition hover:border-white/[0.14]"
                      >
                        <span
                          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px]"
                          style={{ backgroundColor: `${item.color}22` }}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: item.color,
                              boxShadow: `0 0 8px ${item.color}`,
                            }}
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium">{item.title}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] tabular-nums text-muted">
                            <Clock size={10} />
                            {item.time}
                            {item.endTime ? ` – ${item.endTime}` : ""}
                          </p>
                          {item.event.description && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-muted">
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

            <div className="card p-4">
              <p className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted/70">
                <CalendarDays size={14} className="text-accent" />
                {t("calendar.upcoming")}
              </p>
              {upcoming.length === 0 ? (
                <p className="py-3 text-center text-xs text-muted">
                  {t("calendar.noEventsHint")}
                </p>
              ) : (
                <div className="space-y-1">
                  {upcoming.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectDate(item.date)}
                      className="flex w-full items-center gap-2 rounded-[10px] px-2 py-1.5 text-left text-xs transition hover:bg-hover"
                    >
                      {item.reminder ? (
                        <BellRing size={12} className="shrink-0 text-amber-400" />
                      ) : (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: item.color,
                            boxShadow: `0 0 6px ${item.color}`,
                          }}
                        />
                      )}
                      <span className="min-w-0 flex-1 truncate">{item.title}</span>
                      <span className="shrink-0 text-[10px] tabular-nums text-muted">
                        {formatDayLabel(item.date, lang)} · {item.time}
                      </span>
                    </button>
                  ))}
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
