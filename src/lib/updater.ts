import { isTauri } from "./env";
import type { Update } from "@tauri-apps/plugin-updater";

let pendingUpdate: Update | null = null;

export interface UpdateInfo {
  version: string;
  body: string | null;
  date: string | null;
}

export function updaterSupported(): boolean {
  return isTauri();
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (!isTauri()) return null;
  const { check } = await import("@tauri-apps/plugin-updater");
  if (pendingUpdate) {
    try {
      await pendingUpdate.close();
    } catch {
      /* ignore */
    }
    pendingUpdate = null;
  }
  const update = await check({ timeout: 15000 });
  if (!update) return null;
  pendingUpdate = update;
  return {
    version: update.version,
    body: update.body ?? null,
    date: update.date ?? null,
  };
}

export async function installPendingUpdate(
  onProgress: (percent: number) => void,
): Promise<void> {
  if (!pendingUpdate) throw new Error("No pending update");
  const update = pendingUpdate;
  let total = 0;
  let downloaded = 0;
  await update.downloadAndInstall(
    (event) => {
      if (event.event === "Started") {
        total = event.data.contentLength ?? 0;
        downloaded = 0;
        onProgress(0);
      } else if (event.event === "Progress") {
        downloaded += event.data.chunkLength;
        if (total > 0) {
          onProgress(Math.min(99, Math.round((downloaded / total) * 100)));
        }
      } else if (event.event === "Finished") {
        onProgress(100);
      }
    },
    { timeout: 120000 },
  );
  onProgress(100);
  pendingUpdate = null;
  try {
    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
  } catch {
    /* On Windows the updater installer relaunches the app automatically */
  }
}
