import { isTauri } from "./env";

export async function sendNotification(title: string, body: string): Promise<void> {
  try {
    if (isTauri()) {
      const mod = await import("@tauri-apps/plugin-notification");
      let granted = await mod.isPermissionGranted();
      if (!granted) granted = (await mod.requestPermission()) === "granted";
      if (granted) mod.sendNotification({ title, body });
      return;
    }
    if (typeof Notification !== "undefined") {
      if (Notification.permission === "granted") {
        new Notification(title, { body });
      } else if (Notification.permission !== "denied") {
        const res = await Notification.requestPermission();
        if (res === "granted") new Notification(title, { body });
      }
    }
  } catch (err) {
    console.warn("Notification failed", err);
  }
}

export async function requestNotificationPermission(): Promise<void> {
  try {
    if (isTauri()) {
      const mod = await import("@tauri-apps/plugin-notification");
      if (!(await mod.isPermissionGranted())) await mod.requestPermission();
      return;
    }
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      await Notification.requestPermission();
    }
  } catch (err) {
    console.warn("Notification permission request failed", err);
  }
}

export function playChime(kind: "success" | "focus" | "reminder" = "reminder"): void {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes =
      kind === "success"
        ? [523.25, 659.25, 783.99]
        : kind === "focus"
          ? [440, 554.37, 659.25, 880]
          : [880, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "focus" ? "triangle" : "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + i * (kind === "focus" ? 0.18 : 0.11);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(kind === "success" ? 0.1 : 0.11, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.46);
    });
    window.setTimeout(() => void ctx.close(), notes.length * 260 + 700);
  } catch {
    /* ignore */
  }
}

export function playBeep(): void {
  playChime("reminder");
}
