import { invoke } from "@tauri-apps/api/core";
import type {
  CalendarEvent,
  Goal,
  Language,
  Note,
  NoteGroup,
  Priority,
  Project,
  QuickNote,
  Reminder,
  Task,
  TaskStatus,
  WidgetConfig,
} from "../types";
import { isTauri } from "./env";
import { newId } from "./ids";
import { nowISO, toISODate } from "./date";
import { useSettingsStore } from "../stores/settingsStore";
import { useTaskStore } from "../stores/taskStore";
import { useProjectStore } from "../stores/projectStore";
import {
  useNoteGroupStore,
  useNoteStore,
  useQuickNoteStore,
} from "../stores/noteStore";
import { useCalendarStore } from "../stores/calendarStore";
import { useGoalStore } from "../stores/goalStore";
import { useReminderStore } from "../stores/reminderStore";

type Obj = Record<string, unknown>;

function asObj(value: unknown): Obj | null {
  return value && typeof value === "object" ? (value as Obj) : null;
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function strOrNull(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

const OLD_WIDGET_MAP: Record<string, { type: string; size: WidgetConfig["size"] }> = {
  greeting: { type: "greeting", size: "large" },
  "quick-stats": { type: "stats", size: "large" },
  "tasks-today": { type: "tasks", size: "large" },
  calendar: { type: "calendar", size: "medium" },
  weather: { type: "weather", size: "medium" },
  "recent-notes": { type: "notes", size: "medium" },
  clipboard: { type: "capture", size: "large" },
  "work-hours": { type: "goals", size: "medium" },
};

const OLD_PRIORITY: Record<string, Priority> = {
  low: "low",
  medium: "medium",
  high: "high",
  urgent: "urgent",
};

const OLD_STATUS: Record<string, TaskStatus> = {
  todo: "todo",
  "in-progress": "in_progress",
  in_progress: "in_progress",
  done: "done",
  completed: "done",
};

function parseFile(files: Record<string, string>, name: string): Obj | null {
  const raw = files[name];
  if (!raw) return null;
  try {
    const parsed = asObj(JSON.parse(raw));
    return asObj(parsed?.state) ?? parsed;
  } catch {
    return null;
  }
}

export async function importLegacyData(): Promise<boolean> {
  if (!isTauri()) return false;
  let raw: string;
  try {
    raw = await invoke<string>("read_legacy_data");
  } catch {
    return false;
  }
  let files: Record<string, string>;
  try {
    files = JSON.parse(raw) as Record<string, string>;
  } catch {
    return false;
  }
  if (!files || Object.keys(files).length === 0) return false;

  let imported = false;
  const now = nowISO();

  // Settings
  const appState = parseFile(files, "zyra-app.json");
  const oldSettings = asObj(appState?.settings);
  if (oldSettings) {
    const theme = asObj(oldSettings.theme);
    const layout = asObj(appState?.layout);
    const widgets: WidgetConfig[] = [];
    for (const w of arr(layout?.widgets)) {
      const item = asObj(w);
      if (!item) continue;
      const mapped = OLD_WIDGET_MAP[str(item.type)];
      if (!mapped) continue;
      widgets.push({
        id: str(item.id, newId("widget")),
        type: mapped.type,
        visible: item.visible !== false,
        size: mapped.size,
      });
    }
    const lang = str(oldSettings.language, "en");
    const language: Language = ["en", "es", "fr", "de", "pt"].includes(lang)
      ? (lang as Language)
      : "en";
    const accent = str(theme?.accentColor, "#dc2626");
    const patch: Record<string, unknown> = {
      username: str(oldSettings.username, "Player"),
      notifications: oldSettings.notifications !== false,
      soundsEnabled: oldSettings.soundsEnabled !== false,
      language,
    };
    if (/^#[0-9a-fA-F]{6}$/.test(accent)) patch.accentColor = accent;
    if (widgets.length > 0) patch.widgets = widgets;
    await useSettingsStore.getState().update(patch);
    imported = true;
  }

  // Notes, quick notes, groups
  const notesState = parseFile(files, "zyra-notes.json");
  if (notesState) {
    for (const raw of arr(notesState.groups)) {
      const g = asObj(raw);
      if (!g) continue;
      const group: NoteGroup = {
        id: str(g.id, newId("group")),
        name: str(g.name, "Group"),
        color: str(g.color, "#3b82f6"),
        createdAt: str(g.createdAt, now),
        updatedAt: str(g.updatedAt, now),
      };
      await useNoteGroupStore.getState().add(group);
      imported = true;
    }
    for (const raw of arr(notesState.notes)) {
      const n = asObj(raw);
      if (!n) continue;
      const note: Note = {
        id: str(n.id, newId("note")),
        title: str(n.title),
        content: str(n.content),
        groupId: strOrNull(n.groupId),
        pinned: n.pinned === true,
        createdAt: str(n.createdAt, now),
        updatedAt: str(n.updatedAt, now),
      };
      await useNoteStore.getState().add(note);
      imported = true;
    }
    for (const raw of arr(notesState.quickNotes)) {
      const q = asObj(raw);
      if (!q) continue;
      const note: QuickNote = {
        id: str(q.id, newId("qnote")),
        content: str(q.content),
        color: str(q.color, "#fbbf24"),
        createdAt: str(q.createdAt, now),
        updatedAt: str(q.updatedAt, now),
      };
      await useQuickNoteStore.getState().add(note);
      imported = true;
    }
  }

  // Tasks
  const taskState = parseFile(files, "zyra-tasks.json");
  for (const raw of arr(taskState?.tasks)) {
    const tk = asObj(raw);
    if (!tk) continue;
    const subtasks = arr(tk.subtasks).map((rawSub) => {
      const s = asObj(rawSub) ?? {};
      return { id: str(s.id, newId("sub")), title: str(s.title), done: s.done === true };
    });
    const task: Task = {
      id: str(tk.id, newId("task")),
      title: str(tk.title),
      description: str(tk.description),
      projectId: strOrNull(tk.projectId),
      priority: OLD_PRIORITY[str(tk.priority)] ?? "medium",
      status: OLD_STATUS[str(tk.status)] ?? "todo",
      dueDate: strOrNull(tk.dueDate),
      tags: arr(tk.tags).map((t) => str(t)).filter(Boolean),
      subtasks,
      createdAt: str(tk.createdAt, now),
      updatedAt: str(tk.updatedAt, now),
      completedAt: strOrNull(tk.completedAt),
    };
    await useTaskStore.getState().add(task);
    imported = true;
  }

  // Projects
  const projectState = parseFile(files, "zyra-projects.json");
  for (const raw of arr(projectState?.projects)) {
    const p = asObj(raw);
    if (!p) continue;
    const project: Project = {
      id: str(p.id, newId("project")),
      name: str(p.name, "Project"),
      description: str(p.description),
      color: str(p.color, "#dc2626"),
      createdAt: str(p.createdAt, now),
      updatedAt: str(p.updatedAt, now),
    };
    await useProjectStore.getState().add(project);
    imported = true;
  }

  // Calendar events
  const calendarState = parseFile(files, "zyra-calendar.json");
  for (const raw of arr(calendarState?.events)) {
    const e = asObj(raw);
    if (!e) continue;
    const event: CalendarEvent = {
      id: str(e.id, newId("event")),
      title: str(e.title),
      description: str(e.description),
      date: str(e.date, toISODate(new Date())),
      startTime: str(e.startTime ?? e.start, "09:00"),
      endTime: str(e.endTime ?? e.end, "10:00"),
      color: str(e.color, "#dc2626"),
      createdAt: str(e.createdAt, now),
      updatedAt: str(e.updatedAt, now),
    };
    await useCalendarStore.getState().add(event);
    imported = true;
  }

  // Goals
  const goalState = parseFile(files, "zyra-goals.json");
  for (const raw of arr(goalState?.goals)) {
    const g = asObj(raw);
    if (!g) continue;
    const milestones = arr(g.milestones).map((rawMs) => {
      const ms = asObj(rawMs) ?? {};
      return { id: str(ms.id, newId("ms")), title: str(ms.title), done: ms.done === true };
    });
    const goal: Goal = {
      id: str(g.id, newId("goal")),
      title: str(g.title),
      description: str(g.description),
      target: Math.max(1, num(g.target, 1)),
      current: Math.max(0, num(g.current, 0)),
      unit: str(g.unit),
      deadline: strOrNull(g.deadline),
      color: str(g.color, "#dc2626"),
      milestones,
      createdAt: str(g.createdAt, now),
      updatedAt: str(g.updatedAt, now),
    };
    await useGoalStore.getState().add(goal);
    imported = true;
  }

  // Reminders
  const reminderState = parseFile(files, "zyra-reminders.json");
  for (const raw of arr(reminderState?.reminders)) {
    const r = asObj(raw);
    if (!r) continue;
    const repeat = str(r.repeat, "none");
    const reminder: Reminder = {
      id: str(r.id, newId("reminder")),
      title: str(r.title),
      datetime: str(r.datetime ?? r.date, ""),
      repeat: ["none", "daily", "weekly", "monthly"].includes(repeat)
        ? (repeat as Reminder["repeat"])
        : "none",
      enabled: r.enabled !== false,
      lastTriggeredAt: strOrNull(r.lastTriggeredAt),
      createdAt: str(r.createdAt, now),
      updatedAt: str(r.updatedAt, now),
    };
    if (!reminder.datetime) continue;
    await useReminderStore.getState().add(reminder);
    imported = true;
  }

  return imported;
}
