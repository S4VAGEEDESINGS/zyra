import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  CheckSquare,
  NotebookPen,
  StickyNote,
  FolderKanban,
  CalendarDays,
  Target,
  LayoutDashboard,
  Bell,
  UserCircle2,
  Settings,
  Timer,
  Wrench,
  BarChart3,
  BellRing,
  Plus,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
  Palette,
  type LucideIcon,
} from "lucide-react";
import type { SectionId } from "../types";
import { useT, type TKey } from "../lib/i18n";
import { useUiStore } from "../stores/uiStore";
import { useTaskStore } from "../stores/taskStore";
import { useNoteStore, useQuickNoteStore } from "../stores/noteStore";
import { useProjectStore } from "../stores/projectStore";
import { useCalendarStore } from "../stores/calendarStore";
import { useGoalStore } from "../stores/goalStore";

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  sub: string;
  icon: LucideIcon;
  iconColor?: string;
  run: () => void;
}

export function SearchModal() {
  const t = useT();
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);
  const setView = useUiStore((s) => s.setView);
  const setQuickCapture = useUiStore((s) => s.setQuickCapture);
  const setNotificationsOpen = useUiStore((s) => s.setNotificationsOpen);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const tasks = useTaskStore((s) => s.items);
  const notes = useNoteStore((s) => s.items);
  const quickNotes = useQuickNoteStore((s) => s.items);
  const projects = useProjectStore((s) => s.items);
  const events = useCalendarStore((s) => s.items);
  const goals = useGoalStore((s) => s.items);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const match = (...values: (string | null | undefined)[]) =>
      !q || values.some((v) => (v ?? "").toLowerCase().includes(q));

    const navActions: { label: TKey; view: SectionId; icon: LucideIcon }[] = [
      { label: "nav.dashboard", view: "dashboard", icon: LayoutDashboard },
      { label: "nav.tasks", view: "tasks", icon: CheckSquare },
      { label: "nav.projects", view: "projects", icon: FolderKanban },
      { label: "nav.calendar", view: "calendar", icon: CalendarDays },
      { label: "nav.notes", view: "notes", icon: NotebookPen },
      { label: "nav.quickNotes", view: "quicknotes", icon: StickyNote },
      { label: "nav.goals", view: "goals", icon: Target },
      { label: "nav.reminders", view: "reminders", icon: BellRing },
      { label: "nav.focus", view: "focus", icon: Timer },
      { label: "nav.statistics", view: "statistics", icon: BarChart3 },
      { label: "nav.tools", view: "tools", icon: Wrench },
      { label: "nav.personalize", view: "personalize", icon: Palette },
      { label: "nav.settings", view: "settings", icon: Settings },
    ];

    const close = () => setOpen(false);

    const out: PaletteItem[] = [];

    const actions: PaletteItem[] = [
      {
        id: "action-capture-task",
        group: t("cmd.actions"),
        title: t("cmd.newTask"),
        sub: "Ctrl+N",
        icon: Plus,
        iconColor: "rgb(var(--c-accent))",
        run: () => {
          close();
          setQuickCapture("task");
        },
      },
      {
        id: "action-capture-note",
        group: t("cmd.actions"),
        title: t("cmd.newQuickNote"),
        sub: "ZYRA",
        icon: StickyNote,
        iconColor: "#fbbf24",
        run: () => {
          close();
          setQuickCapture("note");
        },
      },
      {
        id: "action-notifications",
        group: t("cmd.actions"),
        title: t("cmd.openNotifications"),
        sub: t("notif.title"),
        icon: Bell,
        iconColor: "#38bdf8",
        run: () => {
          close();
          setNotificationsOpen(true);
        },
      },
      {
        id: "action-account",
        group: t("cmd.actions"),
        title: t("cmd.openAccount"),
        sub: t("nav.account"),
        icon: UserCircle2,
        iconColor: "#a78bfa",
        run: () => {
          close();
          setView("account");
        },
      },
    ].filter((a) => match(a.title));

    for (const a of actions) out.push(a);

    for (const nav of navActions) {
      const label = t(nav.label);
      if (!match(label)) continue;
      out.push({
        id: `nav-${nav.view}`,
        group: t("cmd.navigate"),
        title: label,
        sub: "",
        icon: nav.icon,
        run: () => {
          close();
          setView(nav.view);
        },
      });
    }

    if (q) {
      const addGroup = (
        group: string,
        icon: LucideIcon,
        list: { id: string; title: string; sub: string; view: SectionId }[],
      ) => {
        list.slice(0, 5).forEach((r) =>
          out.push({
            id: `${group}-${r.id}`,
            group,
            title: r.title,
            sub: r.sub,
            icon,
            run: () => {
              close();
              setView(r.view);
            },
          }),
        );
      };

      addGroup(
        t("search.tasks"),
        CheckSquare,
        tasks
          .filter((task) => match(task.title, task.description))
          .map((task) => ({
            id: task.id,
            title: task.title || "—",
            sub: task.description,
            view: "tasks" as SectionId,
          })),
      );
      addGroup(
        t("search.notes"),
        NotebookPen,
        notes
          .filter((note) => match(note.title, note.content.replace(/<[^>]+>/g, " ")))
          .map((note) => ({
            id: note.id,
            title: note.title || t("notes.untitled"),
            sub: note.content.replace(/<[^>]+>/g, " ").slice(0, 80),
            view: "notes" as SectionId,
          })),
      );
      addGroup(
        t("search.quickNotes"),
        StickyNote,
        quickNotes
          .filter((note) => match(note.content))
          .map((note) => ({
            id: note.id,
            title: note.content.slice(0, 60),
            sub: "",
            view: "quicknotes" as SectionId,
          })),
      );
      addGroup(
        t("search.projects"),
        FolderKanban,
        projects
          .filter((project) => match(project.name, project.description))
          .map((project) => ({
            id: project.id,
            title: project.name,
            sub: project.description,
            view: "projects" as SectionId,
          })),
      );
      addGroup(
        t("search.events"),
        CalendarDays,
        events
          .filter((event) => match(event.title, event.description))
          .map((event) => ({
            id: event.id,
            title: event.title || "—",
            sub: event.date,
            view: "calendar" as SectionId,
          })),
      );
      addGroup(
        t("search.goals"),
        Target,
        goals
          .filter((goal) => match(goal.title, goal.description))
          .map((goal) => ({
            id: goal.id,
            title: goal.title || "—",
            sub: goal.description,
            view: "goals" as SectionId,
          })),
      );
    }

    return out;
  }, [query, t, tasks, notes, quickNotes, projects, events, goals, setOpen, setView, setQuickCapture, setNotificationsOpen]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>("[data-active='true']");
    node?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const grouped: { group: string; items: PaletteItem[] }[] = [];
  for (const item of items) {
    const last = grouped[grouped.length - 1];
    if (last && last.group === item.group) last.items.push(item);
    else grouped.push({ group: item.group, items: [item] });
  }

  const runActive = () => {
    const item = items[active];
    if (item) item.run();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/45 p-4 pt-[11vh] backdrop-blur-[10px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="glass-strong w-full max-w-2xl animate-scale-in overflow-hidden rounded-[24px]">
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-5 py-3.5">
          <Search size={18} className="shrink-0 text-accent" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => (items.length === 0 ? 0 : (a + 1) % items.length));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (items.length === 0 ? 0 : (a - 1 + items.length) % items.length));
              } else if (e.key === "Enter") {
                e.preventDefault();
                runActive();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
              }
            }}
            placeholder={t("search.placeholder")}
            className="min-w-0 flex-1 bg-transparent text-base text-content outline-none placeholder:text-muted/55"
          />
          <kbd className="rounded-[6px] border border-white/[0.12] bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-muted/80">
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[16px] border border-white/[0.1] bg-white/[0.05] text-muted">
                <Search size={20} />
              </div>
              <p className="text-sm font-medium">{t("search.noResults")}</p>
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="mb-1.5">
                <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/60">
                  {section.group}
                </p>
                {section.items.map((item) => {
                  const index = items.indexOf(item);
                  const isActive = index === active;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-active={isActive}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => item.run()}
                      className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left transition ${
                        isActive ? "bg-white/[0.1] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" : ""
                      }`}
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                        style={{
                          backgroundColor: item.iconColor
                            ? item.iconColor
                            : "rgb(var(--c-muted) / 0.16)",
                          color: item.iconColor ?? "rgb(var(--c-muted))",
                        }}
                      >
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{item.title}</span>
                        {item.sub && (
                          <span className="block truncate text-[11px] text-muted/80">{item.sub}</span>
                        )}
                      </span>
                      {isActive && (
                        <CornerDownLeft size={13} className="shrink-0 text-muted/70" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.08] bg-black/10 px-5 py-2.5 text-[11px] text-muted/75">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <ArrowUp size={12} />
              <ArrowDown size={12} />
              {t("cmd.footerNav")}
            </span>
            <span className="flex items-center gap-1.5">
              <CornerDownLeft size={12} />
              {t("cmd.footerOpen")}
            </span>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted/50">
            ZYRA Command
          </span>
        </div>
      </div>
    </div>
  );
}

