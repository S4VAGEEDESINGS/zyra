import { create } from "zustand";

export type SyncPhase = "no_account" | "syncing" | "synced" | "offline" | "error";

interface SyncState {
  phase: SyncPhase;
  lastSyncAt: number | null;
  pending: number;
  error: string | null;
}

export const useSyncStore = create<SyncState>(() => ({
  phase: "no_account",
  lastSyncAt: null,
  pending: 0,
  error: null,
}));
