import type { StoredItem } from "../types";
import { repo, onRepoEvent } from "../lib/repo";
import { useSyncStore } from "../stores/syncStore";
import { LocalStubProvider } from "./localStubProvider";
import { SupabaseProvider } from "./supabaseProvider";
import type { Session, SyncProvider } from "./types";

function readEnv(): { url: string; key: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (url && key) return { url, key };
  return null;
}

export function isCloudConfigured(): boolean {
  return readEnv() !== null;
}

let providerInstance: SyncProvider | null = null;

export function getProvider(): SyncProvider {
  if (!providerInstance) {
    const env = readEnv();
    providerInstance = env
      ? new SupabaseProvider(env.url, env.key)
      : new LocalStubProvider();
  }
  return providerInstance;
}

let currentSession: Session | null = null;

export function setActiveSession(session: Session | null): void {
  currentSession = session;
  if (!session) {
    useSyncStore.setState({ phase: "no_account", pending: 0, error: null });
  }
}

export function getActiveSession(): Session | null {
  return currentSession;
}

let syncingPromise: Promise<boolean> | null = null;

async function doSync(): Promise<boolean> {
  const session = currentSession;
  if (!session) {
    useSyncStore.setState({ phase: "no_account" });
    return false;
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const pending = (await repo.getOutbox()).length;
    useSyncStore.setState({ phase: "offline", pending });
    return false;
  }
  const provider = getProvider();
  useSyncStore.setState({ phase: "syncing", error: null });
  try {
    const outbox = await repo.getOutbox();
    if (outbox.length > 0) {
      const items: StoredItem[] = [];
      for (const entry of outbox) {
        const item = await repo.getItem(entry.collection, entry.itemId);
        if (item) items.push(item);
      }
      await provider.push(items);
      await repo.clearOutbox(outbox);
    }

    const lastKey = `sync:last:${session.userId}`;
    const lastRaw = await repo.getMeta(lastKey);
    const last = lastRaw ? Number(lastRaw) : 0;
    const remote = await provider.pull(Number.isFinite(last) ? last : 0);
    if (remote.length > 0) {
      await repo.applyRemote(remote);
      const maxTs = remote.reduce((m, r) => Math.max(m, r.updatedAt), last);
      await repo.setMeta(lastKey, String(maxTs));
    }

    const pending = (await repo.getOutbox()).length;
    const now = Date.now();
    await repo.setMeta("sync:lastSyncAt", String(now));
    useSyncStore.setState({ phase: "synced", pending, lastSyncAt: now, error: null });
    return true;
  } catch (err) {
    console.error("Sync error", err);
    const pending = (await repo.getOutbox()).length;
    useSyncStore.setState({
      phase: "error",
      pending,
      error: err instanceof Error ? err.message : "sync error",
    });
    return false;
  }
}

export function syncNow(): Promise<boolean> {
  if (syncingPromise) return syncingPromise;
  syncingPromise = doSync().finally(() => {
    syncingPromise = null;
  });
  return syncingPromise;
}

async function refreshPending(): Promise<void> {
  const pending = (await repo.getOutbox()).length;
  useSyncStore.setState({ pending });
}

let cleanupEngine: (() => void) | null = null;

export function startSyncEngine(): () => void {
  if (cleanupEngine) return cleanupEngine;

  let timer: number | null = null;

  const schedule = () => {
    if (!currentSession) return;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      void syncNow();
    }, 1200);
  };

  const offRepo = onRepoEvent((event) => {
    if (!currentSession) return;
    if (event === "local") {
      void refreshPending();
      schedule();
    } else if (event === "remote" || event === "cleared") {
      void refreshPending();
    }
  });

  const onOnline = () => {
    if (currentSession) void syncNow();
  };
  const onOffline = () => {
    if (currentSession) useSyncStore.setState({ phase: "offline" });
  };
  const onVisible = () => {
    if (document.visibilityState === "visible" && currentSession) void syncNow();
  };

  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", onVisible);
  const interval = window.setInterval(() => {
    if (currentSession && document.visibilityState === "visible") void syncNow();
  }, 60000);

  cleanupEngine = () => {
    offRepo();
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    document.removeEventListener("visibilitychange", onVisible);
    window.clearInterval(interval);
    if (timer !== null) window.clearTimeout(timer);
    cleanupEngine = null;
  };
  return cleanupEngine;
}
