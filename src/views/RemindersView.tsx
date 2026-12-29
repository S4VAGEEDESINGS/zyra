import { useEffect, useState } from "react";
import { Plus, BellRing, Pencil, Trash2, Repeat, Clock } from "lucide-react";
import type { Reminder, ReminderRepeat } from "../types";
import { useT, type TKey } from "../lib/i18n";
import { formatDateTimePrefs } from "../lib/date";
import {
  useReminderStore,
  createReminder,
  updateReminder,
  toInputDateTime,
} from "../stores/reminderStore";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  Toggle,
} from "../components/ui";

const REPEAT_LABEL: Record<ReminderRepeat, TKey> = {
  none: "reminders.repeatNone",
  daily: "reminders.repeatDaily",
  weekly: "reminders.repeatWeekly",
  monthly: "reminders.repeatMonthly",
};

export function RemindersPanel() {
  const t = useT();
  const reminders = useReminderStore((s) => s.items);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [deleting, setDeleting] = useState<Reminder | null>(null);

  const sorted = [...reminders].sort((a, b) => a.datetime.localeCompare(b.datetime));
  const now = Date.now();

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  return (
    <div className="card relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl"
      />
      <div className="relative border-b border-white/[0.07] px-5 pb-5 pt-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] border border-amber-400/25 bg-amber-400/10 text-amber-300 shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_16px_36px_-18px_rgb(251_191_36/0.6)]">
              <BellRing size={25} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h2 className="text-gradient text-3xl font-semibold tracking-tight sm:text-4xl">
                  {t("reminders.title")}
                </h2>
                <span className="inline-flex items-center rounded-full border border-white/[0.09] bg-white/[0.055] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted">
                  {reminders.length}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted">{t("reminders.subtitle")}</p>
            </div>
          </div>
          <Button icon={<Plus size={16} />} onClick={openNew}>
            {t("reminders.newReminder")}
          </Button>
        </div>
      </div>

      <div className="relative p-4 sm:p-5">
        {sorted.length === 0 ? (
          <EmptyState
            icon={<BellRing size={22} />}
            title={t("reminders.noReminders")}
            hint={t("reminders.noRemindersHint")}
            action={
              <Button icon={<Plus size={15} />} onClick={openNew}>
                {t("reminders.newReminder")}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {sorted.map((reminder) => {
              const due = new Date(reminder.datetime).getTime();
              const past = due < now;
              const overdue = past && reminder.enabled;
              return (
                <div
                  key={reminder.id}
                  className={`group relative flex items-start gap-3 overflow-hidden rounded-[16px] border p-3.5 transition ${
                    overdue
                      ? "border-red-400/25 bg-gradient-to-b from-red-500/[0.075] to-red-500/[0.02] hover:border-red-400/40"
                      : "border-white/[0.07] bg-gradient-to-b from-white/[0.045] to-white/[0.015] hover:border-white/[0.16] hover:from-white/[0.075] hover:to-white/[0.025]"
                  } ${reminder.enabled ? "" : "opacity-55"}`}
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] ${
                      overdue
                        ? "bg-red-600/15 text-red-400"
                        : "border border-amber-400/20 bg-amber-400/10 text-amber-300"
                    }`}
                  >
                    <BellRing size={18} />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="truncate text-sm font-semibold tracking-tight">
                      {reminder.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock size={11} />
                        {formatDateTimePrefs(reminder.datetime)}
                      </span>
                      {reminder.repeat !== "none" && (
                        <span className="chip border-amber-400/20 bg-amber-400/10 text-amber-300">
                          <Repeat size={10} /> {t(REPEAT_LABEL[reminder.repeat])}
                        </span>
                      )}
                      {overdue && (
                        <span className="chip border-red-400/20 bg-red-500/10 text-red-400">
                          {t("reminders.past")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <Toggle
                      checked={reminder.enabled}
                      onChange={(enabled) => void updateReminder(reminder.id, { enabled })}
                      label={t("reminders.enabled")}
                    />
                    <div className="flex items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                      <IconButton
                        label={t("common.edit")}
                        onClick={() => {
                          setEditing(reminder);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton label={t("common.delete")} onClick={() => setDeleting(reminder)}>
                        <Trash2 size={14} />
                      </IconButton>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ReminderModal
        open={modalOpen}
        reminder={editing}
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
          if (deleting) void useReminderStore.getState().remove(deleting.id);
        }}
      />
    </div>
  );
}

function ReminderModal({
  open,
  reminder,
  onClose,
}: {
  open: boolean;
  reminder: Reminder | null;
  onClose: () => void;
}) {
  const t = useT();
  const [title, setTitle] = useState("");
  const [datetime, setDatetime] = useState("");
  const [repeat, setRepeat] = useState<ReminderRepeat>("none");

  useEffect(() => {
    if (!open) return;
    if (reminder) {
      setTitle(reminder.title);
      setDatetime(reminder.datetime);
      setRepeat(reminder.repeat);
    } else {
      setTitle("");
      setDatetime(toInputDateTime(new Date(Date.now() + 60 * 60 * 1000)));
      setRepeat("none");
    }
  }, [open, reminder]);

  const save = async () => {
    if (!title.trim() || !datetime) return;
    if (reminder) {
      await updateReminder(reminder.id, { title: title.trim(), datetime, repeat, enabled: true });
    } else {
      await createReminder({ title: title.trim(), datetime, repeat, enabled: true });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={reminder ? t("reminders.editReminder") : t("reminders.newReminder")}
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
          <label className="label">{t("reminders.reminderTitle")}</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("reminders.reminderTitlePlaceholder")}
            className="input"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{t("reminders.datetime")}</label>
            <input
              type="datetime-local"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">{t("reminders.repeat")}</label>
            <select
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as ReminderRepeat)}
              className="input"
            >
              <option value="none">{t("reminders.repeatNone")}</option>
              <option value="daily">{t("reminders.repeatDaily")}</option>
              <option value="weekly">{t("reminders.repeatWeekly")}</option>
              <option value="monthly">{t("reminders.repeatMonthly")}</option>
            </select>
          </div>
        </div>
      </div>
    </Modal>
  );
}
