import type { StoredItem } from "../types";
import { isTauri } from "./env";
import {
  decryptWithKey,
  encryptWithKey,
  generateDataKey,
  importDataKey,
  isEncryptedPayload,
} from "./crypto";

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

const MASTER_KEY_META = "security:masterKey";
const LOCAL_MASTER_KEY = "zyra.local.master.v1";

async function protectKey(rawBase64: string): Promise<string> {
  const { invoke } = await import("@tauri-apps/api/core");
  return await invoke<string>("protect_secret", { data: rawBase64 });
}

async function unprotectKey(protectedBase64: string): Promise<string> {
  const { invoke } = await import("@tauri-apps/api/core");
  return await invoke<string>("unprotect_secret", { data: protectedBase64 });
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
  private aesKey: CryptoKey | null = null;

  async init(): Promise<void> {
    const mod = await import("@tauri-apps/plugin-sql");
    this.db = (await mod.default.load("sqlite:zyra.db")) as unknown as SqlDb;
    await this.ensureKey();
    await this.migratePlaintext();
  }

  private getDb(): SqlDb {
    if (!this.db) throw new Error("Database not initialized");
    return this.db;
  }

  /**
   * Every row is encrypted at rest with AES-256-GCM. The random master key is
   * wrapped with Windows DPAPI (CryptProtectData), so another Windows user or a
   * copied database file cannot decrypt it.
   */
  private async ensureKey(): Promise<CryptoKey> {
    if (this.aesKey) return this.aesKey;
    const db = this.getDb();
    const rows = await db.select<{ value: string }[]>(
      "SELECT value FROM meta WHERE key = $1",
      [MASTER_KEY_META],
    );
    if (rows.length > 0 && rows[0].value) {
      const raw = await unprotectKey(rows[0].value);
      this.aesKey = await importDataKey(raw);
      return this.aesKey;
    }
    const raw = await generateDataKey();
    const wrapped = await protectKey(raw);
    await db.execute(
      `INSERT INTO meta (key, value) VALUES ($1, $2)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [MASTER_KEY_META, wrapped],
    );
    this.aesKey = await importDataKey(raw);
    return this.aesKey;
  }

  private async decryptData(raw: string): Promise<unknown> {
    if (!isEncryptedPayload(raw)) return JSON.parse(raw);
    const key = await this.ensureKey();
    return JSON.parse(await decryptWithKey(raw, key));
  }

  private async encryptData(data: unknown): Promise<string> {
    const key = await this.ensureKey();
    return encryptWithKey(JSON.stringify(data), key);
  }

  private async migratePlaintext(): Promise<void> {
    const db = this.getDb();
    const key = await this.ensureKey();
    const items = await db.select<{ collection: string; id: string; data: string }[]>(
      "SELECT collection, id, data FROM items",
    );
    for (const row of items) {
      if (isEncryptedPayload(row.data)) continue;
      const encrypted = await encryptWithKey(row.data, key);
      await db.execute(
        "UPDATE items SET data = $3 WHERE collection = $1 AND id = $2",
        [row.collection, row.id, encrypted],
      );
    }
    const meta = await db.select<{ key: string; value: string }[]>(
      "SELECT key, value FROM meta",
    );
    for (const row of meta) {
      if (row.key === MASTER_KEY_META || isEncryptedPayload(row.value)) continue;
      const encrypted = await encryptWithKey(row.value, key);
      await db.execute("UPDATE meta SET value = $2 WHERE key = $1", [
        row.key,
        encrypted,
      ]);
    }
  }

  private async parseRow(row: ItemRow): Promise<StoredItem> {
    return {
      collection: row.collection,
      id: row.id,
      data: await this.decryptData(row.data),
      updatedAt: Number(row.updated_at),
      deletedAt: row.deleted_at === null ? null : Number(row.deleted_at),
    };
  }

  async getAllRaw(): Promise<StoredItem[]> {
    const rows = await this.getDb().select<ItemRow[]>(
      "SELECT collection, id, data, updated_at, deleted_at FROM items",
    );
    return Promise.all(rows.map((r) => this.parseRow(r)));
  }

  async getCollection<T>(collection: string): Promise<T[]> {
    const rows = await this.getDb().select<ItemRow[]>(
      "SELECT collection, id, data, updated_at, deleted_at FROM items WHERE collection = $1 AND deleted_at IS NULL",
      [collection],
    );
    return Promise.all(rows.map(async (r) => (await this.decryptData(r.data)) as T));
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
    const encrypted = await this.encryptData(data);
    await db.execute(
      `INSERT INTO items (collection, id, data, updated_at, deleted_at)
       VALUES ($1, $2, $3, $4, NULL)
       ON CONFLICT(collection, id) DO UPDATE SET
         data = excluded.data, updated_at = excluded.updated_at, deleted_at = NULL`,
      [collection, id, encrypted, updatedAt],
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
    const all = await db.select<
      { collection: string; id: string; updated_at: number }[]
    >("SELECT collection, id, updated_at FROM items");
    const localMap = new Map<string, number>();
    for (const it of all) {
      localMap.set(`${it.collection}\u0000${it.id}`, Number(it.updated_at));
    }
    let changed = false;
    for (const remote of items) {
      const key = `${remote.collection}\u0000${remote.id}`;
      const localUpdatedAt = localMap.get(key);
      const shouldApply = localUpdatedAt === undefined || remote.updatedAt > localUpdatedAt;
      if (!shouldApply) continue;
      const encrypted = await this.encryptData(remote.data);
      await db.execute(
        `INSERT INTO items (collection, id, data, updated_at, deleted_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT(collection, id) DO UPDATE SET
           data = excluded.data, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
        [remote.collection, remote.id, encrypted, remote.updatedAt, remote.deletedAt],
      );
      localMap.set(key, remote.updatedAt);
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
      const encrypted = await this.encryptData(remote.data);
      await db.execute(
        `INSERT INTO items (collection, id, data, updated_at, deleted_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT(collection, id) DO UPDATE SET
           data = excluded.data, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at`,
        [remote.collection, remote.id, encrypted, remote.updatedAt, remote.deletedAt],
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
    if (rows.length === 0) return null;
    const raw = rows[0].value;
    if (raw === "") return "";
    if (!isEncryptedPayload(raw)) return raw;
    const keyObj = await this.ensureKey();
    return decryptWithKey(raw, keyObj);
  }

  async setMeta(key: string, value: string): Promise<void> {
    const stored =
      value === ""
        ? ""
        : await encryptWithKey(value, await this.ensureKey());
    await this.getDb().execute(
      `INSERT INTO meta (key, value) VALUES ($1, $2)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, stored],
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
    this.aesKey = null;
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
  private aesKey: CryptoKey | null = null;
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

  private async ensureKey(): Promise<CryptoKey> {
    if (this.aesKey) return this.aesKey;
    const storage = this.getStorage();
    let raw: string | null = null;
    try {
      raw = storage?.getItem(LOCAL_MASTER_KEY) ?? null;
    } catch {
      raw = null;
    }
    if (!raw) {
      raw = await generateDataKey();
      try {
        storage?.setItem(LOCAL_MASTER_KEY, raw);
      } catch {
        /* memory-only key if storage is unavailable */
      }
    }
    this.aesKey = await importDataKey(raw);
    return this.aesKey;
  }

  private async encryptValue(value: unknown): Promise<string> {
    const key = await this.ensureKey();
    return encryptWithKey(JSON.stringify(value), key);
  }

  private async decryptValue(raw: unknown): Promise<unknown> {
    if (typeof raw !== "string") return raw;
    if (!isEncryptedPayload(raw)) {
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    }
    const key = await this.ensureKey();
    return JSON.parse(await decryptWithKey(raw, key));
  }

  async init(): Promise<void> {
    const storage = this.getStorage();
    if (storage) {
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
    await this.ensureKey();
    await this.migratePlaintext();
  }

  private async migratePlaintext(): Promise<void> {
    const key = await this.ensureKey();
    let changed = false;
    for (const item of Object.values(this.state.items)) {
      const data = item.data as unknown;
      if (typeof data === "string" && isEncryptedPayload(data)) continue;
      item.data = await encryptWithKey(
        typeof data === "string" ? data : JSON.stringify(data),
        key,
      );
      changed = true;
    }
    for (const [k, value] of Object.entries(this.state.meta)) {
      if (k === "__outbox" || isEncryptedPayload(value)) continue;
      this.state.meta[k] = await encryptWithKey(value, key);
      changed = true;
    }
    if (changed) this.persist();
  }

  private persist() {
    const storage = this.getStorage();
    if (storage) storage.setItem(this.key, JSON.stringify(this.state));
  }

  private k(collection: string, id: string) {
    return `${collection}\u0000${id}`;
  }

  async getAllRaw(): Promise<StoredItem[]> {
    return Promise.all(
      Object.values(this.state.items).map(async (item) => ({
        ...item,
        data: await this.decryptValue(item.data),
      })),
    );
  }

  async getCollection<T>(collection: string): Promise<T[]> {
    const rows = Object.values(this.state.items).filter(
      (i) => i.collection === collection && i.deletedAt === null,
    );
    return Promise.all(rows.map(async (i) => (await this.decryptValue(i.data)) as T));
  }

  async getItem(collection: string, id: string): Promise<StoredItem | null> {
    const item = this.state.items[this.k(collection, id)];
    if (!item) return null;
    return { ...item, data: await this.decryptValue(item.data) };
  }

  async put(
    collection: string,
    id: string,
    data: unknown,
    opts?: { updatedAt?: number; outbox?: boolean },
  ): Promise<void> {
    const updatedAt = opts?.updatedAt ?? Date.now();
    const encrypted = await this.encryptValue(data);
    this.state.items[this.k(collection, id)] = {
      collection,
      id,
      data: encrypted,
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
        this.state.items[key] = {
          ...remote,
          data: await this.encryptValue(remote.data),
        };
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
      this.state.items[this.k(remote.collection, remote.id)] = {
        ...remote,
        data: await this.encryptValue(remote.data),
      };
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
    const raw = this.state.meta[key];
    if (raw === undefined) return null;
    if (raw === "" || !isEncryptedPayload(raw)) return raw;
    const keyObj = await this.ensureKey();
    return decryptWithKey(raw, keyObj);
  }

  async setMeta(key: string, value: string): Promise<void> {
    if (key === "__outbox") {
      this.state.meta[key] = value;
    } else {
      this.state.meta[key] =
        value === "" ? "" : await encryptWithKey(value, await this.ensureKey());
    }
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
