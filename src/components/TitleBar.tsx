import { Minus, Square, X, Plus, Bell, Cloud, CloudOff, RefreshCw } from "lucide-react";
import { isTauri } from "../lib/env";
import { useT, type TKey } from "../lib/i18n";
import { useUiStore } from "../stores/uiStore";
import { useSyncStore } from "../stores/syncStore";
import { useNotificationStore } from "../stores/notificationStore";
import type { SectionId } from "../types";

const VIEW_LABEL: Record<SectionId, TKey> = {
  dashboard: "nav.dashboard",
  personalize: "nav.personalize",
  tasks: "nav.tasks",
  projects: "nav.projects",
  calendar: "nav.calendar",
  notes: "nav.notes",
  quicknotes: "nav.quickNotes",
  goals: "nav.goals",
  reminders: "nav.reminders",
  focus: "nav.focus",
  statistics: "nav.statistics",
  tools: "nav.tools",
  settings: "nav.settings",
  account: "nav.account",
};

export function TitleBar() {
  const t = useT();
  const tauri = isTauri();
  const view = useUiStore((s) => s.view);
  const setQuickCapture = useUiStore((s) => s.setQuickCapture);
  const notificationsOpen = useUiStore((s) => s.notificationsOpen);
  const setNotificationsOpen = useUiStore((s) => s.setNotificationsOpen);
  const phase = useSyncStore((s) => s.phase);
  const unread = useNotificationStore((s) => s.items.filter((n) => !n.read).length);

  const control = async (action: "minimize" | "toggleMaximize" | "close") => {
    if (!tauri) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    if (action === "minimize") await win.minimize();
    else if (action === "toggleMaximize") await win.toggleMaximize();
    else await win.close();
  };

  const syncDot =
    phase === "synced"
      ? { color: "#34d399", Icon: Cloud, label: t("account.allSynced") }
      : phase === "syncing"
        ? { color: "#38bdf8", Icon: RefreshCw, label: t("account.syncing") }
        : phase === "offline"
          ? { color: "#fbbf24", Icon: CloudOff, label: t("account.offline") }
          : phase === "error"
            ? { color: "#f87171", Icon: CloudOff, label: t("account.syncError") }
            : { color: "rgb(var(--c-muted))", Icon: CloudOff, label: t("account.localMode") };

  return (
    <header
      data-tauri-drag-region
      className="drag-region titlebar-glass relative z-20 flex h-12 shrink-0 items-center justify-between px-4"
    >
      <div data-tauri-drag-region className="flex items-center gap-2.5">
        <img
          src="/icon.png"
          alt="ZYRA"
          className="h-5 w-5 rounded-[6px] shadow-[0_0_16px_-2px_rgb(var(--c-accent)/0.9)]"
          draggable={false}
        />
        <span className="text-[11px] font-semibold tracking-[0.32em] text-content/85">ZYRA</span>
        <span className="hidden rounded-full border border-white/[0.1] bg-white/[0.05] px-1.5 py-px text-[8px] font-medium uppercase tracking-wider text-muted/70 sm:inline">
          2.0
        </span>
      </div>

      <div
        data-tauri-drag-region
        className="glass pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full !border-white/[0.1] px-3.5 py-1.5 text-[11px] md:flex"
        style={{ boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.1)" }}
      >
        <span className="font-medium tracking-tight text-content/90">{t(VIEW_LABEL[view])}</span>
        <span className="h-3 w-px bg-white/15" />
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: syncDot.color, boxShadow: `0 0 8px ${syncDot.color}` }}
        />
        <span className="max-w-[160px] truncate text-muted/90">{syncDot.label}</span>
      </div>

      <div className="no-drag flex items-center gap-1">
        <button
          type="button"
          title={t("quick.title")}
          onClick={() => setQuickCapture("task")}
          className="icon-btn h-8 w-8 rounded-[9px]"
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          title={t("notif.open")}
          onClick={() => setNotificationsOpen(!notificationsOpen)}
          className={`icon-btn relative h-8 w-8 rounded-[9px] ${
            notificationsOpen ? "bg-white/[0.1] text-content" : ""
          }`}
        >
          <Bell size={15} />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-accent px-0.5 text-[8px] font-bold accent-fg shadow-[0_0_10px_-1px_rgb(var(--c-accent)/0.9)]">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>

        {tauri && (
          <>
            <span className="mx-1 h-4 w-px bg-white/10" />
            <button
              type="button"
              aria-label={t("titlebar.minimize")}
              title={t("titlebar.minimize")}
              onClick={() => void control("minimize")}
              className="flex h-7 w-9 items-center justify-center rounded-[8px] text-muted/80 transition hover:bg-white/10 hover:text-content active:scale-90"
            >
              <Minus size={13} />
            </button>
            <button
              type="button"
              aria-label={t("titlebar.maximize")}
              title={t("titlebar.maximize")}
              onClick={() => void control("toggleMaximize")}
              className="flex h-7 w-9 items-center justify-center rounded-[8px] text-muted/80 transition hover:bg-white/10 hover:text-content active:scale-90"
            >
              <Square size={10} />
            </button>
            <button
              type="button"
              aria-label={t("titlebar.close")}
              title={t("titlebar.close")}
              onClick={() => void control("close")}
              className="flex h-7 w-9 items-center justify-center rounded-[8px] text-muted/80 transition hover:bg-red-500/90 hover:text-white active:scale-90"
            >
              <X size={14} />
            </button>
          </>
        )}
      </div>
    </header>
  );
}
