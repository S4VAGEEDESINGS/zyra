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
} from "lucide-react";
import type { CalendarEvent, EventRecurrence } from "../types";
import { eventOccursOn } from "../lib/eventRecurrence";
import { useT } from "../lib/i18n";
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
import { useSettingsStore } from "../stores/settingsStore";
import {
  Button,
  ColorPicker,
  ConfirmDialog,
  IconButton,
  Modal,
  PageHeader,
} from "../components/ui";

export function CalendarView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const events = useCalendarStore((s) => s.items);
  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(todayISO());
  const [viewMode, setViewMode] = useState<"month" | "week" | "day">("month");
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

  const selectedEvents = useMemo(() => {
    const cached = eventsByDay.get(selected);
    if (cached) return cached;
    return events
      .filter((event) => eventOccursOn(event, selected))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [eventsByDay, events, selected]);

  const upcoming = useMemo(() => {
    const out: { event: CalendarEvent; date: string }[] = [];
    const start = new Date();
    for (let i = 0; i < 21; i++) {
      const iso = toISODate(addDays(start, i));
      for (const event of events) {
        if (eventOccursOn(event, iso)) out.push({ event, date: iso });
      }
    }
    return out
      .sort((a, b) => (a.date + a.event.startTime).localeCompare(b.date + b.event.startTime))
      .slice(0, 7);
  }, [events]);

  const changeMonth = (delta: number) => {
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

  const switchView = (mode: "month" | "week" | "day") => {
    if (mode === viewMode) return;
    if (mode === "month") {
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
    } else if (mode === "week") {
      setCursor(new Date(`${selected}T00:00:00`));
    } else {
      setCursor(new Date(`${selected}T00:00:00`));
    }
    setViewMode(mode);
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
          <Button icon={<Plus size={16} />} onClick={() => openNew(selected)}>
            {t("calendar.newEvent")}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
        <div className="card p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold capitalize">{headerLabel}</h2>
            <div className="flex items-center gap-2">
              <div className="segmented">
                <button
                  type="button"
                  onClick={() => switchView("month")}
                  className={`segmented-item ${viewMode === "month" ? "active active-accent" : ""}`}
                >
                  {t("calendar.month")}
                </button>
                <button
                  type="button"
                  onClick={() => switchView("week")}
                  className={`segmented-item ${viewMode === "week" ? "active active-accent" : ""}`}
                >
                  {t("calendar.week")}
                </button>
                <button
                  type="button"
                  onClick={() => switchView("day")}
                  className={`segmented-item ${viewMode === "day" ? "active active-accent" : ""}`}
                >
                  {t("calendar.day")}
                </button>
              </div>
              <IconButton label={t("calendar.prev")} onClick={() => changeMonth(-1)}>
                <ChevronLeft size={17} />
              </IconButton>
              <Button
                variant="outline"
                onClick={() => {
                  const now = new Date();
                  setCursor(
                    viewMode === "month"
                      ? new Date(now.getFullYear(), now.getMonth(), 1)
                      : now,
                  );
                  setSelected(today);
                }}
              >
                {t("calendar.today")}
              </Button>
              <IconButton label={t("calendar.next")} onClick={() => changeMonth(1)}>
                <ChevronRight size={17} />
              </IconButton>
            </div>
          </div>

          {viewMode === "day" ? (
            <div className="space-y-2">
              {selectedEvents.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-white/[0.1] py-12 text-center">
                  <p className="text-sm font-medium">{t("calendar.noEvents")}</p>
                  <p className="mt-1 text-xs text-muted">{t("calendar.noEventsHint")}</p>
                </div>
              ) : (
                selectedEvents.map((event) => (
                  <div
                    key={event.id}
                    className="group flex items-start gap-3 rounded-[16px] border border-white/[0.08] bg-white/[0.03] p-4 transition hover:border-white/[0.16]"
                  >
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: event.color, boxShadow: `0 0 8px ${event.color}` }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{event.title}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                        <Clock size={12} />
                        {event.startTime}
                        {event.endTime ? ` – ${event.endTime}` : ""}
                      </p>
                      {event.description && (
                        <p className="mt-1.5 text-xs leading-relaxed text-muted">
                          {event.description}
                        </p>
                      )}
                      {event.recurrence && event.recurrence !== "none" && (
                        <span className="chip mt-2">
                          <Repeat size={10} />
                          {t(
                            event.recurrence === "daily"
                              ? "calendar.recurrenceDaily"
                              : event.recurrence === "weekly"
                                ? "calendar.recurrenceWeekly"
                                : event.recurrence === "monthly"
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
                          setEditing(event);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton label={t("common.delete")} onClick={() => setDeleting(event)}>
                        <Trash2 size={14} />
                      </IconButton>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : viewMode === "week" ? (
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, i) => {
                const iso = toISODate(day);
                const isToday = iso === today;
                const isSelected = iso === selected;
                const dayEvents = eventsByDay.get(iso) ?? [];
                return (
                  <div
                    key={iso}
                    onClick={() => setSelected(iso)}
                    onDoubleClick={() => openNew(iso)}
                    className={`flex min-h-[260px] min-w-[92px] cursor-pointer flex-col rounded-[14px] border p-2 transition ${
                      isSelected
                        ? "border-accent/55 bg-accent/[0.06]"
                        : "border-white/[0.06] bg-white/[0.025] hover:border-white/[0.14] hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="mb-2 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted/80">
                        {dayNames[i] ?? format(day, "EEE")}
                      </p>
                      <span
                        className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium ${
                          isToday
                            ? "bg-accent accent-fg shadow-[0_4px_12px_-4px_rgb(var(--c-accent))]"
                            : "text-content"
                        }`}
                      >
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayEvents.map((event) => (
                        <button
                          key={event.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing(event);
                            setModalOpen(true);
                          }}
                          className="w-full rounded-[8px] border-l-2 px-2 py-1.5 text-left transition hover:brightness-125"
                          style={{
                            backgroundColor: `${event.color}1c`,
                            borderLeftColor: event.color,
                          }}
                        >
                          <p className="truncate text-[11px] font-medium" style={{ color: event.color }}>
                            {event.title}
                          </p>
                          <p className="mt-0.5 text-[10px] text-muted">
                            {event.startTime}
                            {event.endTime ? ` – ${event.endTime}` : ""}
                          </p>
                        </button>
                      ))}
                      {dayEvents.length === 0 && (
                        <p className="pt-3 text-center text-[10px] text-muted/45">—</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1">
              {dayNames.map((name) => (
                <div key={name} className="pb-2 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
                  {name}
                </div>
              ))}
              {days.map((day) => {
                const iso = toISODate(day);
                const inMonth = day.getMonth() === cursor.getMonth();
                const isToday = iso === today;
                const isSelected = iso === selected;
                const dayEvents = eventsByDay.get(iso) ?? [];
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelected(iso)}
                    onDoubleClick={() => openNew(iso)}
                    className={`flex min-h-[88px] flex-col rounded-[12px] border p-1.5 text-left transition ${
                      isSelected
                        ? "border-accent/60 bg-accent/[0.06]"
                        : "border-transparent hover:border-white/[0.1] hover:bg-white/[0.045]"
                    } ${inMonth ? "" : "opacity-40"}`}
                  >
                    <span
                      className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                        isToday ? "bg-accent accent-fg font-semibold" : "text-content"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    <div className="space-y-1 overflow-hidden">
                      {dayEvents.slice(0, 3).map((event) => (
                        <div
                          key={event.id}
                          className="truncate rounded-[6px] px-1.5 py-0.5 text-[10px] font-medium leading-tight"
                          style={{
                            backgroundColor: `${event.color}25`,
                            color: event.color,
                          }}
                        >
                          {event.startTime} {event.title}
                        </div>
                      ))}
                      {dayEvents.length > 3 && (
                        <p className="px-1 text-[10px] text-muted">+{dayEvents.length - 3}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium">{formatDayLabel(selected, lang)}</p>
              <IconButton label={t("calendar.newEvent")} onClick={() => openNew(selected)}>
                <Plus size={16} />
              </IconButton>
            </div>
            {selectedEvents.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted">{t("calendar.noEvents")}</p>
            ) : (
              <div className="space-y-2">
                {selectedEvents.map((event) => (
                  <div key={event.id} className="group flex items-start gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.045] p-2.5">
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: event.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{event.title}</p>
                      <p className="flex items-center gap-1 text-[11px] text-muted">
                        <Clock size={11} />
                        {event.startTime}
                        {event.endTime ? ` - ${event.endTime}` : ""}
                      </p>
                      {event.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted">{event.description}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                      <IconButton
                        label={t("common.edit")}
                        onClick={() => {
                          setEditing(event);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil size={13} />
                      </IconButton>
                      <IconButton label={t("common.delete")} onClick={() => setDeleting(event)}>
                        <Trash2 size={13} />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-medium">
              <CalendarDays size={15} className="text-accent" />
              {t("calendar.upcoming")}
            </p>
            {upcoming.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted">{t("calendar.noEventsHint")}</p>
            ) : (
              <div className="space-y-1.5">
                {upcoming.map(({ event, date }) => (
                  <button
                    key={`${event.id}-${date}`}
                    type="button"
                    onClick={() => {
                      setSelected(date);
                      const d = new Date(date + "T00:00:00");
                      setCursor(
                        viewMode === "month"
                          ? new Date(d.getFullYear(), d.getMonth(), 1)
                          : d,
                      );
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-hover"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: event.color }} />
                    <span className="min-w-0 flex-1 truncate">{event.title}</span>
                    <span className="shrink-0 text-[10px] text-muted">
                      {formatDayLabel(date, lang)} · {event.startTime}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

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
