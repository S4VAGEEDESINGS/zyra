import { createCollectionStore } from "./collectionStore";
import type { Note, NoteGroup, QuickNote } from "../types";
import { newId } from "../lib/ids";
import { nowISO, todayISO } from "../lib/date";
import { useStatsStore } from "./statsStore";

export const useNoteStore = createCollectionStore<Note>("notes");
export const useQuickNoteStore = createCollectionStore<QuickNote>("quickNotes");
export const useNoteGroupStore = createCollectionStore<NoteGroup>("noteGroups");

export const QUICK_NOTE_COLORS = [
  "#0066ff",
  "#34c759",
  "#ff9f0a",
  "#ff3b30",
  "#af52de",
  "#5ac8fa",
  "#30d158",
  "#ff453a",
];

export async function createNote(partial: Partial<Note> = {}): Promise<Note> {
  const now = nowISO();
  const note: Note = {
    id: newId("note"),
    title: "",
    content: "",
    groupId: null,
    pinned: false,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
  await useNoteStore.getState().add(note);
  const stats = useStatsStore.getState().stats;
  await useStatsStore.getState().bump({ notesCreated: stats.notesCreated + 1 });
  return note;
}

export async function updateNote(id: string, patch: Partial<Note>): Promise<void> {
  await useNoteStore.getState().update(id, { ...patch, updatedAt: nowISO() });
}

export async function createQuickNote(
  content: string,
  color: string,
  extra: Partial<QuickNote> = {},
): Promise<QuickNote> {
  const now = nowISO();
  const note: QuickNote = {
    id: newId("qnote"),
    content,
    color,
    pinned: false,
    favorite: false,
    urgent: false,
    expiresAt: null,
    groupId: null,
    createdAt: now,
    updatedAt: now,
    ...extra,
  };
  await useQuickNoteStore.getState().add(note);
  const stats = useStatsStore.getState().stats;
  const dayKey = todayISO();
  const prevActivity = stats.activityByDay ?? {};
  const day = prevActivity[dayKey] ?? { tasks: 0, minutes: 0 };
  await useStatsStore.getState().bump({
    activityByDay: { ...prevActivity, [dayKey]: { tasks: day.tasks + 1, minutes: day.minutes } },
  });
  return note;
}

export async function cleanupExpiredQuickNotes(): Promise<void> {
  const now = Date.now();
  const store = useQuickNoteStore.getState();
  for (const note of [...store.items]) {
    if (note.expiresAt && new Date(note.expiresAt).getTime() <= now) {
      await store.remove(note.id);
    }
  }
}

export async function createNoteGroup(name: string, color: string): Promise<NoteGroup> {
  const now = nowISO();
  const group: NoteGroup = {
    id: newId("group"),
    name,
    color,
    createdAt: now,
    updatedAt: now,
  };
  await useNoteGroupStore.getState().add(group);
  return group;
}
