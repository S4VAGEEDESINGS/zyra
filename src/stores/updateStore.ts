import { create } from "zustand";
import {
  checkForUpdate,
  installPendingUpdate,
  updaterSupported,
} from "../lib/updater";
import { sendNotification } from "../lib/notify";
import { translate } from "../lib/i18n";
import { useSettingsStore } from "./settingsStore";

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
  lastCheckedAt: number | null;
  check: (silent?: boolean) => Promise<void>;
  checkAuto: (minIntervalMs?: number) => Promise<void>;
  install: () => Promise<void>;
  dismiss: () => void;
}

let lastNotifiedVersion: string | null = null;

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: "idle",
  version: null,
  notes: null,
  progress: 0,
  error: null,
  dismissed: false,
  lastCheckedAt: null,

  async check(silent = false) {
    const current = get().status;
    if (current === "checking" || current === "downloading" || current === "installing") {
      return;
    }
    if (!updaterSupported()) {
      if (!silent) set({ status: "unconfigured", error: null });
      return;
    }
    const prevStatus = current;
    set({ status: silent && prevStatus === "available" ? prevStatus : "checking", error: null });
    try {
      const info = await checkForUpdate();
      const now = Date.now();
      if (info) {
        const sameVersion = get().version === info.version;
        const wasDismissed = get().dismissed && sameVersion;
        set({
          status: "available",
          version: info.version,
          notes: info.body ?? null,
          dismissed: wasDismissed,
          error: null,
          lastCheckedAt: now,
        });
        // If the app is in the background (tray/minimized), notify the user.
        const settings = useSettingsStore.getState().settings;
        const inBackground =
          typeof document !== "undefined" &&
          (document.visibilityState === "hidden" ||
            (typeof document.hasFocus === "function" && !document.hasFocus()));
        if (inBackground && settings.notifications && lastNotifiedVersion !== info.version) {
          lastNotifiedVersion = info.version;
          void sendNotification(
            translate(settings.language, "update.notifyTitle"),
            translate(settings.language, "update.notifyBody", { version: info.version }),
          );
        }
      } else {
        set({
          status: "up-to-date",
          version: null,
          notes: null,
          error: null,
          lastCheckedAt: now,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set(
        silent
          ? {
              status: prevStatus === "available" ? "available" : "idle",
              error: message,
              lastCheckedAt: Date.now(),
            }
          : { status: "error", error: message, lastCheckedAt: Date.now() },
      );
    }
  },

  async checkAuto(minIntervalMs = 60000) {
    const st = get();
    if (st.status === "checking" || st.status === "downloading" || st.status === "installing") {
      return;
    }
    if (st.lastCheckedAt && Date.now() - st.lastCheckedAt < minIntervalMs) return;
    await get().check(true);
  },

  async install() {
    if (get().status !== "available") return;
    set({ status: "downloading", progress: 0, error: null });
    try {
      // Always resolve the newest release right before downloading so users
      // who stayed on an older build skip straight to the latest version.
      const latest = await checkForUpdate();
      if (!latest) {
        set({ status: "up-to-date", version: null, notes: null });
        return;
      }
      set({ version: latest.version, notes: latest.body ?? null });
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
