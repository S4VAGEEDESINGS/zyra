import { createCollectionStore } from "./collectionStore";
import type { ProjectCard, ProjectCardKind, ProjectColumn } from "../types";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";

export const useProjectCardStore = createCollectionStore<ProjectCard>("projectCards");

export const CARD_COLUMNS: ProjectColumn[] = ["ideas", "todo", "doing", "done"];

export const CARD_COLORS = [
  "#fbbf24",
  "#fb923c",
  "#f43f5e",
  "#a855f7",
  "#3b82f6",
  "#10b981",
  "#94a3b8",
];

export function newProjectCard(
  partial: Partial<ProjectCard> & { projectId: string },
): ProjectCard {
  const now = nowISO();
  return {
    id: newId("card"),
    kind: "note",
    title: "",
    content: "",
    color: CARD_COLORS[Math.floor(Math.random() * CARD_COLORS.length)],
    column: "ideas",
    order: 0,
    done: false,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export async function createProjectCard(
  partial: Partial<ProjectCard> & { projectId: string },
): Promise<ProjectCard> {
  const store = useProjectCardStore.getState();
  const column = partial.column ?? "ideas";
  const siblings = store.items.filter(
    (c) => c.projectId === partial.projectId && c.column === column,
  );
  const order =
    siblings.reduce((max, c) => Math.max(max, c.order), 0) + 1;
  const card = newProjectCard({ ...partial, column, order });
  await store.add(card);
  return card;
}

export async function updateProjectCard(
  id: string,
  patch: Partial<ProjectCard>,
): Promise<void> {
  await useProjectCardStore.getState().update(id, { ...patch, updatedAt: nowISO() });
}

export async function updateProjectCardKind(id: string, kind: ProjectCardKind): Promise<void> {
  await updateProjectCard(id, { kind });
}

export async function moveProjectCard(
  id: string,
  column: ProjectColumn,
  beforeCardId?: string | null,
): Promise<ProjectCard[]> {
  const store = useProjectCardStore.getState();
  const card = store.items.find((c) => c.id === id);
  if (!card) return store.items;
  const others = store.items.filter(
    (c) => c.projectId === card.projectId && c.id !== id && c.column === column,
  );
  const sorted = [...others].sort((a, b) => a.order - b.order);
  let insertAt = sorted.length;
  if (beforeCardId) {
    const idx = sorted.findIndex((c) => c.id === beforeCardId);
    if (idx >= 0) insertAt = idx;
  }
  const ordered = [...sorted.slice(0, insertAt), { ...card, column }, ...sorted.slice(insertAt)];
  for (let i = 0; i < ordered.length; i++) {
    const c = ordered[i];
    const changed = c.column !== column || c.order !== i + 1 || c.id === card.id;
    if (changed) {
      await store.update(c.id, {
        column,
        order: i + 1,
        updatedAt: c.id === card.id ? nowISO() : c.updatedAt,
        done: column === "done",
      });
    }
  }
  return useProjectCardStore.getState().items;
}

export function reorderCards(
  cards: ProjectCard[],
  id: string,
  column: ProjectColumn,
  beforeId?: string | null,
): ProjectCard[] {
  const card = cards.find((c) => c.id === id);
  if (!card) return cards;
  const others = cards
    .filter((c) => c.projectId === card.projectId && c.id !== id && c.column === column)
    .sort((a, b) => a.order - b.order);
  let insertAt = others.length;
  if (beforeId) {
    const idx = others.findIndex((c) => c.id === beforeId);
    if (idx >= 0) insertAt = idx;
  }
  const ordered = [...others.slice(0, insertAt), card, ...others.slice(insertAt)];
  const orderMap = new Map<string, number>();
  ordered.forEach((c, i) => orderMap.set(c.id, i + 1));
  const now = nowISO();
  return cards.map((c) => {
    if (c.projectId !== card.projectId) return c;
    if (c.column === column) {
      const order = orderMap.get(c.id);
      if (order === undefined) return c;
      const done = column === "done";
      if (c.id === id) {
        return { ...c, column, order, done, updatedAt: now };
      }
      return c.order === order && c.done === done ? c : { ...c, order, done };
    }
    if (c.id === id) {
      const order = orderMap.get(c.id) ?? c.order;
      return { ...c, column, order, done: column === "done", updatedAt: now };
    }
    return c;
  });
}

export async function toggleProjectCardDone(id: string): Promise<void> {
  const store = useProjectCardStore.getState();
  const card = store.items.find((c) => c.id === id);
  if (!card) return;
  const done = !card.done;
  const column: ProjectColumn = done ? "done" : card.column === "done" ? "todo" : card.column;
  await store.update(id, { done, column, updatedAt: nowISO() });
}
