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

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedCtx) return sharedCtx;
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedCtx = new Ctx();
  } catch {
    return null;
  }
  return sharedCtx;
}

function resumeAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
}

/**
 * Must be called on app start: creates the shared AudioContext and registers
 * one-shot user-gesture listeners so Chromium/WebView2 autoplay policy lets
 * us play chimes later (e.g. from timers or reminders without a recent click).
 */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx || typeof window === "undefined") return;
  resumeAudio();
  const handler = () => {
    resumeAudio();
    // Play a near-silent pulse inside the gesture to fully unlock audio output.
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.02);
    } catch {
      /* ignore */
    }
  };
  window.addEventListener("pointerdown", handler, { capture: true, passive: true });
  window.addEventListener("keydown", handler, { capture: true });
}

export async function playChime(
  kind: "success" | "focus" | "reminder" = "reminder",
): Promise<void> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        /* ignore */
      }
    }
    const notes =
      kind === "success"
        ? [523.25, 659.25, 783.99]
        : kind === "focus"
          ? [440, 554.37, 659.25, 880]
          : [880, 880];
    const volume = kind === "success" ? 0.13 : 0.16;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "focus" ? "triangle" : "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + 0.02 + i * (kind === "focus" ? 0.18 : 0.11);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.46);
    });
  } catch {
    /* ignore */
  }
}

export function playBeep(): void {
  void playChime("reminder");
}
