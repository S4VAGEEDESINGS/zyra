import type { StoredItem } from "../types";
import { isTauri } from "./env";

export interface OutboxEntry {
  collection: string;
  itemId: string;
  updatedAt: number;
}

export type RepoEvent = "local" | "remote" | "cleared";
type Listener = (event: RepoEvent) => void;

const listeners = new Set<Listener>();

export function onRepoEvent(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function emit(event: RepoEvent) {
  listeners.forEach((l) => {
    try {
      l(event);
    } catch (err) {
      console.error("repo listener error", err);
    }
  });
}

export interface Repository {
  init(): Promise<void>;
  getAllRaw(): Promise<StoredItem[]>;
  getCollection<T>(collection: string): Promise<T[]>;
  getItem(collection: string, id: string): Promise<StoredItem | null>;
  put(
    collection: string,
    id: string,
    data: unknown,
    opts?: { updatedAt?: number; outbox?: boolean },
  ): Promise<void>;
  applyRemote(items: StoredItem[]): Promise<boolean>;
  replaceWithRemote(items: StoredItem[]): Promise<void>;
  softDelete(collection: string, id: string): Promise<void>;
  getOutbox(): Promise<OutboxEntry[]>;
  clearOutbox(entries: OutboxEntry[]): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
  clearItems(): Promise<void>;
  resetAll(): Promise<void>;
}

/* ------------------------------- SQLite (Tauri) ------------------------------- */

type SqlDb = {
  select<T>(sql: string, params?: unknown[]): Promise<T>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
};

interface ItemRow {
  collection: string;
  id: string;
  data: string;
  updated_at: number;
  deleted_at: number | null;
}

class SqliteRepository implements Repository {
  private db: SqlDb | null = null;

  async init(): Promise<void> {
    const mod = await import("@tauri-apps/plugin-sql");
    this.db = (await mod.default.load("sqlite:zyra.db")) as unknown as SqlDb;
  }

  private getDb(): SqlDb {
    if (!this.db) throw new Error("Database not initialized");
    return this.db;
  }

  private parseRow(row: ItemRow): StoredItem {
    return {
      collection: row.collection,
      id: row.id,
      data: JSON.parse(row.data),
      updatedAt: Number(row.updated_at),
      deletedAt: row.deleted_at === null ? null : Number(row.deleted_at),
    };
  }

  async getAllRaw(): Promise<StoredItem[]> {
    const rows = await this.getDb().select<ItemRow[]>(
      "SELECT collection, id, data, updated_at, deleted_at FROM items",
    );
    return rows.map((r) => this.parseRow(r));
  }

  async getCollection<T>(collection: string): Promise<T[]> {
    const rows = await this.getDb().select<ItemRow[]>(
      "SELECT collection, id, data, updated_at, deleted_at FROM items WHERE collection = $1 AND deleted_at IS NULL",
      [collection],
    );
    return rows.map((r) => JSON.parse(r.data) as T);
  }

  async getItem(collection: string, id: string): Promise<StoredItem | null> {
    const rows = await this.getDb().select<ItemRow[]>(
      "SELECT collection, id, data, updated_at, deleted_at FROM items WHERE collection = $1 AND id = $2",
      [collection, id],
    );
    return rows.length ? this.parseRow(rows[0]) : null;
  }

  async put(
    collection: string,
    id: string,
    data: unknown,
    opts?: { updatedAt?: number; outbox?: boolean },
  ): Promise<void> {
    const db = this.getDb();
    const updatedAt = opts?.updatedAt ?? Date.now();
    await db.execute(
      `INSERT INTO items (collection, id, data, updated_at, deleted_at)
       VALUES ($1, $2, $3, $4, NULL)
       ON CONFLICT(collection, id) DO UPDATE SET
         data = excluded.data, updated_at = excluded.updated_at, deleted_at = NULL`,
      [collection, id, JSON.stringify(data), updatedAt],
    );
    if (opts?.outbox !== false) {
      await db.execute(
        `INSERT INTO outbox (collection, item_id, updated_at) VALUES ($1, $2, $3)
         ON CONFLICT(collection, item_id) DO UPDATE SET updated_at = excluded.updated_at`,
        [collection, id, updatedAt],
      );
      emit("local");
    }
  }

  async applyRemote(items: StoredItem[]): Promise<boolean> {
    const db = this.getDb();
    const all = await this.getAllRaw();
    const localMap = new Map<string, StoredItem>();
    for (const it of all) localMap.set(`${it.collection}\u0000${it.id}`, it);
    let changed = false;
    for (const remote of items) {
      const key = `${remote.collection}\u0000${remote.id}`;
      const local = localMap.get(key);
      const shouldApply = !local || remote.updatedAt > local.updatedAt;
      if (!shouldApply) continue;
      await db.execute(
        `INSERT INTO items (collection, id, data, updated_at, deleted_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT(collection, id) DO UPDATE SET
           data = excluded.data, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
        [
          remote.collection,
          remote.id,
          JSON.stringify(remote.data),
          remote.updatedAt,
          remote.deletedAt,
        ],
      );
      localMap.set(key, remote);
      changed = true;
    }
    if (changed) emit("remote");
    return changed;
  }

  async replaceWithRemote(items: StoredItem[]): Promise<void> {
    const db = this.getDb();
    await db.execute("DELETE FROM outbox");
    await db.execute("DELETE FROM items");
    for (const remote of items) {
      await db.execute(
        `INSERT INTO items (collection, id, data, updated_at, deleted_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT(collection, id) DO UPDATE SET
           data = excluded.data, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
        [
          remote.collection,
          remote.id,
          JSON.stringify(remote.data),
          remote.updatedAt,
          remote.deletedAt,
        ],
      );
    }
    emit("remote");
  }

  async softDelete(collection: string, id: string): Promise<void> {
    const db = this.getDb();
    const now = Date.now();
    await db.execute(
      "UPDATE items SET deleted_at = $3, updated_at = $3 WHERE collection = $1 AND id = $2",
      [collection, id, now],
    );
    await db.execute(
      `INSERT INTO outbox (collection, item_id, updated_at) VALUES ($1, $2, $3)
       ON CONFLICT(collection, item_id) DO UPDATE SET updated_at = excluded.updated_at`,
      [collection, id, now],
    );
    emit("local");
  }

  async getOutbox(): Promise<OutboxEntry[]> {
    const rows = await this.getDb().select<
      { collection: string; item_id: string; updated_at: number }[]
    >("SELECT collection, item_id, updated_at FROM outbox");
    return rows.map((r) => ({
      collection: r.collection,
      itemId: r.item_id,
      updatedAt: Number(r.updated_at),
    }));
  }

  async clearOutbox(entries: OutboxEntry[]): Promise<void> {
    const db = this.getDb();
    for (const e of entries) {
      await db.execute(
        "DELETE FROM outbox WHERE collection = $1 AND item_id = $2 AND updated_at <= $3",
        [e.collection, e.itemId, e.updatedAt],
      );
    }
  }

  async getMeta(key: string): Promise<string | null> {
    const rows = await this.getDb().select<{ value: string }[]>(
      "SELECT value FROM meta WHERE key = $1",
      [key],
    );
    return rows.length ? rows[0].value : null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.getDb().execute(
      `INSERT INTO meta (key, value) VALUES ($1, $2)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value],
    );
  }

  async clearItems(): Promise<void> {
    const db = this.getDb();
    await db.execute("DELETE FROM outbox");
    await db.execute("DELETE FROM items");
    emit("cleared");
  }

  async resetAll(): Promise<void> {
    const db = this.getDb();
    await db.execute("DELETE FROM outbox");
    await db.execute("DELETE FROM items");
    await db.execute("DELETE FROM meta");
    emit("cleared");
  }
}

/* --------------------------- Local (browser / tests) -------------------------- */

interface LocalState {
  items: Record<string, StoredItem>;
  meta: Record<string, string>;
}

export class LocalRepository implements Repository {
  private state: LocalState = { items: {}, meta: {} };
  private readonly key = "zyra.local.db.v1";

  constructor(private readonly storage?: Pick<Storage, "getItem" | "setItem">) {}

  private getStorage(): Pick<Storage, "getItem" | "setItem"> | null {
    if (this.storage) return this.storage;
    try {
      return typeof localStorage !== "undefined" ? localStorage : null;
    } catch {
      return null;
    }
  }

  async init(): Promise<void> {
    const storage = this.getStorage();
    if (!storage) return;
    const raw = storage.getItem(this.key);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as LocalState;
        this.state = { items: parsed.items ?? {}, meta: parsed.meta ?? {} };
      } catch {
        this.state = { items: {}, meta: {} };
      }
    }
  }

  private persist() {
    const storage = this.getStorage();
    if (storage) storage.setItem(this.key, JSON.stringify(this.state));
  }

  private k(collection: string, id: string) {
    return `${collection}\u0000${id}`;
  }

  async getAllRaw(): Promise<StoredItem[]> {
    return Object.values(this.state.items);
  }

  async getCollection<T>(collection: string): Promise<T[]> {
    return Object.values(this.state.items)
      .filter((i) => i.collection === collection && i.deletedAt === null)
      .map((i) => i.data as T);
  }

  async getItem(collection: string, id: string): Promise<StoredItem | null> {
    return this.state.items[this.k(collection, id)] ?? null;
  }

  async put(
    collection: string,
    id: string,
    data: unknown,
    opts?: { updatedAt?: number; outbox?: boolean },
  ): Promise<void> {
    const updatedAt = opts?.updatedAt ?? Date.now();
    this.state.items[this.k(collection, id)] = {
      collection,
      id,
      data,
      updatedAt,
      deletedAt: null,
    };
    this.persist();
    if (opts?.outbox !== false) emit("local");
  }

  async applyRemote(items: StoredItem[]): Promise<boolean> {
    let changed = false;
    for (const remote of items) {
      const key = this.k(remote.collection, remote.id);
      const local = this.state.items[key];
      if (!local || remote.updatedAt > local.updatedAt) {
        this.state.items[key] = { ...remote };
        changed = true;
      }
    }
    if (changed) {
      this.persist();
      emit("remote");
    }
    return changed;
  }

  async replaceWithRemote(items: StoredItem[]): Promise<void> {
    this.state.items = {};
    this.state.meta["__outbox"] = "[]";
    for (const remote of items) {
      this.state.items[this.k(remote.collection, remote.id)] = { ...remote };
    }
    this.persist();
    emit("remote");
  }

  async softDelete(collection: string, id: string): Promise<void> {
    const key = this.k(collection, id);
    const existing = this.state.items[key];
    if (!existing) return;
    const now = Date.now();
    this.state.items[key] = { ...existing, deletedAt: now, updatedAt: now };
    this.persist();
    emit("local");
  }

  async getOutbox(): Promise<OutboxEntry[]> {
    return this.state.meta["__outbox"]
      ? (JSON.parse(this.state.meta["__outbox"]) as OutboxEntry[])
      : [];
  }

  async clearOutbox(entries: OutboxEntry[]): Promise<void> {
    const remaining = (await this.getOutbox()).filter(
      (o) =>
        !entries.some(
          (e) =>
            e.collection === o.collection &&
            e.itemId === o.itemId &&
            o.updatedAt <= e.updatedAt,
        ),
    );
    this.state.meta["__outbox"] = JSON.stringify(remaining);
    this.persist();
  }

  async getMeta(key: string): Promise<string | null> {
    if (key === "__outbox") return this.state.meta["__outbox"] ?? null;
    return this.state.meta[key] ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    this.state.meta[key] = value;
    this.persist();
  }

  async clearItems(): Promise<void> {
    this.state.items = {};
    this.state.meta["__outbox"] = "[]";
    this.persist();
    emit("cleared");
  }

  async resetAll(): Promise<void> {
    this.state = { items: {}, meta: {} };
    this.persist();
    emit("cleared");
  }
}

// LocalRepository overrides put/softDelete/clearOutbox to also maintain the
// outbox. To keep parity with the SQL driver, intercept via a wrapper.
class LocalWithOutbox extends LocalRepository {
  override async put(
    collection: string,
    id: string,
    data: unknown,
    opts?: { updatedAt?: number; outbox?: boolean },
  ): Promise<void> {
    const updatedAt = opts?.updatedAt ?? Date.now();
    await super.put(collection, id, data, { ...opts, updatedAt });
    if (opts?.outbox !== false) {
      await this.addOutbox(collection, id, updatedAt);
    }
  }

  override async softDelete(collection: string, id: string): Promise<void> {
    const existing = await this.getItem(collection, id);
    await super.softDelete(collection, id);
    if (existing) {
      const row = await this.getItem(collection, id);
      await this.addOutbox(collection, id, row?.updatedAt ?? Date.now());
    }
  }

  private async addOutbox(collection: string, itemId: string, updatedAt: number) {
    const entries = await super.getOutbox();
    const filtered = entries.filter(
      (e) => !(e.collection === collection && e.itemId === itemId),
    );
    filtered.push({ collection, itemId, updatedAt });
    await super.setMeta("__outbox", JSON.stringify(filtered));
  }
}

function createRepository(): Repository {
  return isTauri() ? new SqliteRepository() : new LocalWithOutbox();
}

export const repo: Repository = createRepository();

export async function initRepository(): Promise<void> {
  await repo.init();
}
