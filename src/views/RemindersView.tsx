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

  const formatWhen = (value: string): string => formatDateTimePrefs(value);

  return (
    <div className="card p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <BellRing size={18} className="text-accent" />
            {t("reminders.title")}
            <span className="chip !px-2 !py-0">{reminders.length}</span>
          </h2>
          <p className="mt-0.5 text-xs text-muted">{t("reminders.subtitle")}</p>
        </div>
        <Button icon={<Plus size={15} />} onClick={openNew}>
          {t("reminders.newReminder")}
        </Button>
      </div>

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
        <div className="space-y-2">
          {sorted.map((reminder) => {
            const due = new Date(reminder.datetime).getTime();
            const past = due < now;
            return (
              <div
                key={reminder.id}
                className={`group flex items-center gap-3 rounded-[14px] border border-white/[0.07] bg-white/[0.03] p-3.5 transition hover:border-white/[0.14] hover:bg-white/[0.05] ${
                  reminder.enabled ? "" : "opacity-50"
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] ${
                    past && reminder.enabled
                      ? "bg-red-600/15 text-red-400"
                      : "bg-accent/15 text-accent"
                  }`}
                >
                  <Clock size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{reminder.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span className="tabular-nums">{formatWhen(reminder.datetime)}</span>
                    {reminder.repeat !== "none" && (
                      <span className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.055] px-2 py-0.5">
                        <Repeat size={10} /> {t(REPEAT_LABEL[reminder.repeat])}
                      </span>
                    )}
                    {past && reminder.enabled && (
                      <span className="text-red-400">{t("reminders.past")}</span>
                    )}
                  </div>
                </div>
                <Toggle
                  checked={reminder.enabled}
                  onChange={(enabled) => void updateReminder(reminder.id, { enabled })}
                  label={t("reminders.enabled")}
                />
                <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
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
            );
          })}
        </div>
      )}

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
