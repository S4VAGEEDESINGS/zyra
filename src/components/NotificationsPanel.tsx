import {
  Bell,
  BellRing,
  Timer,
  Users,
  CheckCheck,
  Trash2,
  X,
  Clock,
  CheckCircle2,
  MailPlus,
  MessageCircle,
  MessageSquare,
  StickyNote,
  UserPlus,
} from "lucide-react";
import { useT } from "../lib/i18n";
import { formatTimeAgo } from "../lib/date";
import { useNotificationStore, markAllNotificationsRead, clearNotifications, markNotificationRead } from "../stores/notificationStore";
import { snoozeReminder } from "../stores/reminderStore";
import { useUiStore } from "../stores/uiStore";
import { useSettingsStore } from "../stores/settingsStore";

export function NotificationsPanel() {
  const t = useT();
  const open = useUiStore((s) => s.notificationsOpen);
  const setOpen = useUiStore((s) => s.setNotificationsOpen);
  const setView = useUiStore((s) => s.setView);
  const toast = useUiStore((s) => s.toast);
  const lang = useSettingsStore((s) => s.settings.language);
  const items = useNotificationStore((s) => s.items);

  if (!open) return null;

  const sorted = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = sorted.filter((n) => !n.read).length;

  const iconFor = (kind: string) => {
    switch (kind) {
      case "reminder":
        return { Icon: BellRing, color: "#fbbf24" };
      case "focus":
        return { Icon: Timer, color: "#a78bfa" };
      case "invite":
        return { Icon: Users, color: "#38bdf8" };
      case "friend":
        return { Icon: UserPlus, color: "#60a5fa" };
      case "message":
        return { Icon: MessageCircle, color: "#34d399" };
      case "project":
        return { Icon: StickyNote, color: "#fbbf24" };
      default:
        return { Icon: Bell, color: "rgb(var(--c-accent))" };
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[55]"
        onMouseDown={() => setOpen(false)}
        aria-hidden="true"
      />
      <div className="glass-strong fixed right-4 top-14 z-[60] flex max-h-[70vh] w-[370px] animate-scale-in origin-top-right flex-col overflow-hidden rounded-[22px]">
        <div className="flex items-center gap-2 border-b border-white/[0.08] px-4 py-3.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-accent/15 text-accent">
            <Bell size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold tracking-tight">{t("notif.title")}</p>
            <p className="text-[10px] text-muted/80">
              {unread > 0 ? t("account.pendingChanges", { count: unread }) : t("account.allSynced")}
            </p>
          </div>
          {unread > 0 && (
            <button
              type="button"
              title={t("notif.markAllRead")}
              onClick={() => void markAllNotificationsRead()}
              className="icon-btn"
            >
              <CheckCheck size={15} />
            </button>
          )}
          {sorted.length > 0 && (
            <button
              type="button"
              title={t("notif.clearAll")}
              onClick={() => void clearNotifications()}
              className="icon-btn hover:!text-red-400"
            >
              <Trash2 size={15} />
            </button>
          )}
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
            className="icon-btn"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[16px] border border-white/[0.1] bg-white/[0.05] text-muted">
                <Bell size={20} />
              </div>
              <p className="text-sm font-medium">{t("notif.empty")}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{t("notif.emptyHint")}</p>
            </div>
          ) : (
            <div className="space-y-1">
              {sorted.map((notif) => {
                const { Icon, color } = iconFor(notif.kind);
                return (
                  <div
                    key={notif.id}
                    className={`group flex items-start gap-3 rounded-[14px] px-3 py-2.5 transition ${
                      notif.read ? "opacity-60 hover:opacity-90" : "bg-white/[0.045] hover:bg-white/[0.07]"
                    }`}
                  >
                    <span
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: `${color}1f`, color }}
                    >
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-xs font-medium">
                        <span className="truncate">{notif.title}</span>
                        {!notif.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
                        {notif.body}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] text-muted/70">
                        <span>{formatTimeAgo(notif.createdAt, lang)}</span>
                        {notif.kind === "reminder" && notif.refId && (
                          <button
                            type="button"
                            onClick={async () => {
                              await snoozeReminder(notif.refId as string, 10);
                              await markNotificationRead(notif.id);
                              toast(t("notif.snoozed"), "success");
                            }}
                            className="flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-content transition hover:bg-white/[0.1]"
                          >
                            <Clock size={10} /> {t("notif.snooze")}
                          </button>
                        )}
                        {notif.kind === "invite" && notif.refId && (
                          <button
                            type="button"
                            onClick={async () => {
                              await markNotificationRead(notif.id);
                              setView("projects");
                              setOpen(false);
                            }}
                            className="flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-content transition hover:bg-white/[0.1]"
                          >
                            <MailPlus size={10} /> {t("projects.accept")}
                          </button>
                        )}
                        {notif.kind === "project" && notif.refId && (
                          <button
                            type="button"
                            onClick={async () => {
                              await markNotificationRead(notif.id);
                              setView("projects");
                              setOpen(false);
                            }}
                            className="flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-content transition hover:bg-white/[0.1]"
                          >
                            <MessageSquare size={10} /> {t("projects.chatOpen")}
                          </button>
                        )}
                      </div>
                    </div>
                    {!notif.read && notif.kind !== "reminder" && notif.kind !== "invite" && (
                      <button
                        type="button"
                        title={t("notif.markAllRead")}
                        onClick={() => void markNotificationRead(notif.id)}
                        className="mt-1 text-muted/60 opacity-0 transition hover:text-emerald-400 group-hover:opacity-100"
                      >
                        <CheckCircle2 size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
