import {
  LayoutDashboard,
  FolderKanban,
  CalendarDays,
  NotebookPen,
  Users,
  Target,
  Timer,
  BarChart3,
  Wrench,
  History,
  Settings,
  UserCircle2,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Cloud,
  HardDrive,
  Palette,
  type LucideIcon,
} from "lucide-react";
import type { SectionId } from "../types";
import { useT, type TKey } from "../lib/i18n";
import { useUiStore } from "../stores/uiStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useAuthStore } from "../stores/authStore";
import { useCollabStore } from "../stores/collabStore";
import { useFriendsStore, friendCounts } from "../stores/friendsStore";

interface NavItem {
  id: SectionId;
  icon: LucideIcon;
  label: TKey;
  accent: string;
}

const GROUPS: { label: TKey; items: NavItem[] }[] = [
  {
    label: "nav.sectionWorkspace",
    items: [
      { id: "dashboard", icon: LayoutDashboard, label: "nav.dashboard", accent: "#f87171" },
      { id: "projects", icon: FolderKanban, label: "nav.projects", accent: "#38bdf8" },
      { id: "calendar", icon: CalendarDays, label: "nav.calendar", accent: "#a78bfa" },
      { id: "notes", icon: NotebookPen, label: "nav.notes", accent: "#fbbf24" },
      { id: "friends", icon: Users, label: "nav.friends", accent: "#60a5fa" },
    ],
  },
  {
    label: "nav.sectionProductivity",
    items: [
      { id: "goals", icon: Target, label: "nav.goals", accent: "#f472b6" },
      { id: "focus", icon: Timer, label: "nav.focus", accent: "#c084fc" },
      { id: "statistics", icon: BarChart3, label: "nav.statistics", accent: "#2dd4bf" },
      { id: "tools", icon: Wrench, label: "nav.tools", accent: "#94a3b8" },
    ],
  },
  {
    label: "nav.sectionSystem",
    items: [
      { id: "personalize", icon: Palette, label: "nav.personalize", accent: "#f472b6" },
      { id: "account", icon: UserCircle2, label: "nav.account", accent: "#60a5fa" },
      { id: "changelog", icon: History, label: "nav.changes", accent: "#fbbf24" },
      { id: "settings", icon: Settings, label: "nav.settings", accent: "#a1a1aa" },
    ],
  },
];

export function Sidebar() {
  const t = useT();
  const view = useUiStore((s) => s.view);
  const setView = useUiStore((s) => s.setView);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const collapsed = useSettingsStore((s) => s.settings.sidebarCollapsed);
  const updateSettings = useSettingsStore((s) => s.update);
  const shortcuts = useSettingsStore((s) => s.settings.shortcuts);
  const session = useAuthStore((s) => s.session);
  const collabDocs = useCollabStore((s) => s.docs);
  const friendships = useFriendsStore((s) => s.friendships);
  const friendMessages = useFriendsStore((s) => s.messages);
  const pendingInvites = session
    ? collabDocs.filter(
        (d) =>
          d.ownerId !== session.userId &&
          d.members.some(
            (m) =>
              m.email.toLowerCase() === session.email.toLowerCase() &&
              m.status === "pending",
          ),
      ).length
    : 0;
  const friendsBadgeRaw = friendCounts(friendships, friendMessages, session?.userId);
  const friendsBadge = friendsBadgeRaw.pendingIncoming + friendsBadgeRaw.unreadMessages;

  return (
    <aside
      className={`sidebar-glass relative flex shrink-0 flex-col transition-[width] duration-200 ${
        collapsed ? "w-[72px]" : "w-[248px]"
      }`}
    >
      <div className={`flex items-center gap-2.5 px-3 pb-1 pt-3.5 ${collapsed ? "justify-center" : ""}`}>
        <div className="relative">
          <img
            src="/icon.png"
            alt="ZYRA"
            className="h-8 w-8 rounded-[10px] shadow-[0_8px_20px_-8px_rgb(var(--c-accent)/0.9)]"
          />
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[rgb(var(--c-surface))] bg-emerald-400" />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tracking-[0.18em] text-content">ZYRA</p>
            <p className="text-[10px] tracking-wide text-muted/70">Productivity Suite</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => void updateSettings({ sidebarCollapsed: !collapsed })}
          title={collapsed ? "Expand" : "Collapse"}
          className="icon-btn shrink-0"
        >
          {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
        </button>
      </div>

      {!collapsed && (
        <div className="px-3 pb-1 pt-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-[12px] border border-white/[0.09] bg-white/[0.05] px-3 py-2 text-xs text-muted transition hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-content"
          >
            <Search size={14} className="shrink-0" />
            <span className="flex-1 truncate text-left">{t("common.search")}</span>
            <kbd className="rounded-[6px] border border-white/[0.1] bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-muted/80">
              {shortcuts.search ?? "Ctrl+K"}
            </kbd>
          </button>
        </div>
      )}

      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-2">
        {GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="mb-1.5 flex items-center gap-2 px-2.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted/55">
                <span className="h-px w-2.5 bg-accent/50" />
                {t(group.label)}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                const badge =
                  item.id === "projects"
                    ? pendingInvites
                    : item.id === "friends"
                      ? friendsBadge
                      : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={collapsed ? t(item.label) : undefined}
                    onClick={() => setView(item.id)}
                    className={`nav-item relative flex w-full items-center gap-2.5 rounded-[11px] px-2 py-1.5 text-[13px] ${
                      collapsed ? "justify-center" : ""
                    } ${
                      active
                        ? "nav-item-active font-medium"
                        : "text-muted hover:bg-white/[0.055] hover:text-content"
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] transition"
                      style={
                        active
                          ? {
                              backgroundColor: `${item.accent}22`,
                              color: item.accent,
                              boxShadow: `0 4px 12px -6px ${item.accent}`,
                            }
                          : undefined
                      }
                    >
                      <Icon size={16} />
                    </span>
                    {!collapsed && <span className="flex-1 truncate text-left">{t(item.label)}</span>}
                    {!collapsed && badge > 0 && (
                      <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-semibold accent-fg shadow-[0_0_14px_-2px_rgb(var(--c-accent)/0.9)]">
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )}
                    {collapsed && badge > 0 && (
                      <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent shadow-[0_0_8px_rgb(var(--c-accent))]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-1.5 border-t border-white/[0.07] p-2.5">
        <button
          type="button"
          onClick={() => setView("account")}
          title={session ? session.username : t("account.localMode")}
          className={`flex w-full items-center gap-2.5 rounded-[12px] border border-white/[0.08] bg-white/[0.04] px-2.5 py-2 text-left transition hover:border-white/[0.15] hover:bg-white/[0.075] ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <span
            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold uppercase ${
              session
                ? "bg-accent/20 text-accent shadow-[0_0_16px_-4px_rgb(var(--c-accent)/0.9)]"
                : "bg-elevated text-muted"
            }`}
          >
            {session ? (
              (session.username || session.email || "U").slice(0, 1)
            ) : (
              <UserCircle2 size={16} />
            )}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-content">
                {session ? session.username : t("account.localMode")}
              </span>
              <span className="flex items-center gap-1 truncate text-[10px] text-muted/85">
                {session ? (
                  <>
                    <Cloud size={10} className="text-accent" /> {session.email}
                  </>
                ) : (
                  <>
                    <HardDrive size={10} /> {t("account.continueWithoutAccount")}
                  </>
                )}
              </span>
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
