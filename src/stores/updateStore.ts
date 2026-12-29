import { create } from "zustand";
import {
  checkForUpdate,
  installPendingUpdate,
  updaterSupported,
} from "../lib/updater";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "installing"
  | "error"
  | "unconfigured";

interface UpdateState {
  status: UpdateStatus;
  version: string | null;
  notes: string | null;
  progress: number;
  error: string | null;
  dismissed: boolean;
  check: (silent?: boolean) => Promise<void>;
  install: () => Promise<void>;
  dismiss: () => void;
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: "idle",
  version: null,
  notes: null,
  progress: 0,
  error: null,
  dismissed: false,

  async check(silent = false) {
    const current = get().status;
    if (current === "checking" || current === "downloading" || current === "installing") {
      return;
    }
    if (!updaterSupported()) {
      if (!silent) set({ status: "unconfigured", error: null });
      return;
    }
    set({ status: "checking", error: null });
    try {
      const info = await checkForUpdate();
      if (info) {
        set({
          status: "available",
          version: info.version,
          notes: info.body ?? null,
          dismissed: false,
          error: null,
        });
      } else {
        set({ status: "up-to-date", version: null, notes: null, error: null });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set(
        silent
          ? { status: "idle", error: message }
          : { status: "error", error: message },
      );
    }
  },

  async install() {
    if (get().status !== "available") return;
    set({ status: "downloading", progress: 0, error: null });
    try {
      await installPendingUpdate((pct) => {
        set({ progress: pct, status: pct >= 100 ? "installing" : "downloading" });
      });
      set({ status: "installing" });
    } catch (err) {
      set({
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  dismiss() {
    set({ dismissed: true });
  },
}));
