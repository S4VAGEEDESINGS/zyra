import { create } from "zustand";
import { repo } from "../lib/repo";

export interface CollectionState<T extends { id: string }> {
  items: T[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (item: T) => Promise<void>;
  upsert: (item: T) => Promise<void>;
  update: (id: string, patch: Partial<T>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  replaceAll: (items: T[]) => Promise<void>;
}

export function createCollectionStore<T extends { id: string }>(collection: string) {
  return create<CollectionState<T>>((set, get) => ({
    items: [],
    loaded: false,

    async load() {
      const items = await repo.getCollection<T>(collection);
      set({ items, loaded: true });
    },

    async add(item: T) {
      await repo.put(collection, item.id, item);
      set({ items: [...get().items, item] });
    },

    async upsert(item: T) {
      await repo.put(collection, item.id, item);
      const exists = get().items.some((i) => i.id === item.id);
      set({
        items: exists
          ? get().items.map((i) => (i.id === item.id ? item : i))
          : [...get().items, item],
      });
    },

    async update(id: string, patch: Partial<T>) {
      const current = get().items.find((i) => i.id === id);
      if (!current) return;
      const next = { ...current, ...patch } as T;
      await repo.put(collection, id, next);
      set({ items: get().items.map((i) => (i.id === id ? next : i)) });
    },

    async remove(id: string) {
      await repo.softDelete(collection, id);
      set({ items: get().items.filter((i) => i.id !== id) });
    },

    async replaceAll(items: T[]) {
      const now = Date.now();
      for (const item of items) {
        await repo.put(collection, item.id, item, { updatedAt: now });
      }
      set({ items });
    },
  }));
}
