export const SHORTCUT_ACTIONS = [
  "search",
  "newTask",
  "toggleSidebar",
  "focusMode",
  "dashboard",
  "tasks",
  "calendar",
  "notes",
] as const;

export type ShortcutAction = (typeof SHORTCUT_ACTIONS)[number];

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  search: "Ctrl+K",
  newTask: "Ctrl+N",
  toggleSidebar: "Ctrl+B",
  focusMode: "Ctrl+Shift+F",
  dashboard: "Ctrl+1",
  tasks: "Ctrl+2",
  calendar: "Ctrl+3",
  notes: "Ctrl+4",
};

export function defaultShortcuts(): Record<string, string> {
  return { ...DEFAULT_SHORTCUTS };
}

export function normalizeKey(key: string): string {
  if (key === " ") return "Space";
  if (key.length === 1) return key.toUpperCase();
  return key;
}

export function comboFromEvent(e: KeyboardEvent): string | null {
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Meta");
  if (parts.length === 0) return null;
  parts.push(normalizeKey(e.key));
  return parts.join("+");
}

export function matchesShortcut(e: KeyboardEvent, combo: string | undefined): boolean {
  if (!combo) return false;
  const parts = combo.split("+").map((p) => p.trim());
  const key = parts[parts.length - 1];
  if (!key) return false;
  const mods = new Set(parts.slice(0, -1).map((m) => m.toLowerCase()));
  if (
    e.ctrlKey !== mods.has("ctrl") ||
    e.altKey !== mods.has("alt") ||
    e.shiftKey !== mods.has("shift") ||
    e.metaKey !== mods.has("meta")
  ) {
    return false;
  }
  const eKey = normalizeKey(e.key);
  const target = normalizeKey(key);
  if (target.toLowerCase() === eKey.toLowerCase()) return true;
  if (target === "Esc" && e.key === "Escape") return true;
  return false;
}
