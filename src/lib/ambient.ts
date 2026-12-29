export type AmbientId = "off" | "rain" | "cafe" | "fire" | "forest" | "waves";

export const AMBIENT_SOUNDS: { id: AmbientId; labelKey: string }[] = [
  { id: "off", labelKey: "focus.ambientOff" },
  { id: "rain", labelKey: "focus.soundRain" },
  { id: "cafe", labelKey: "focus.soundCafe" },
  { id: "fire", labelKey: "focus.soundFire" },
  { id: "forest", labelKey: "focus.soundForest" },
  { id: "waves", labelKey: "focus.soundWaves" },
];

const PRESETS: Record<
  Exclude<AmbientId, "off">,
  { filter: BiquadFilterType; freq: number; q: number; gain: number; lfoHz?: number; lfoDepth?: number }
> = {
  rain: { filter: "lowpass", freq: 2400, q: 0.4, gain: 0.16, lfoHz: 0.08, lfoDepth: 0.02 },
  cafe: { filter: "lowpass", freq: 750, q: 0.3, gain: 0.2, lfoHz: 0.05, lfoDepth: 0.03 },
  fire: { filter: "lowpass", freq: 520, q: 0.5, gain: 0.22 },
  forest: { filter: "bandpass", freq: 1500, q: 0.7, gain: 0.1, lfoHz: 0.12, lfoDepth: 0.04 },
  waves: { filter: "lowpass", freq: 520, q: 0.4, gain: 0.16, lfoHz: 0.1, lfoDepth: 0.09 },
};

let ctx: AudioContext | null = null;
let source: AudioBufferSourceNode | null = null;
let nodes: AudioNode[] = [];
let lfoTimer: number | null = null;
let masterGain: GainNode | null = null;
let currentId: AmbientId = "off";

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  } catch {
    return null;
  }
  return ctx;
}

function makeNoiseBuffer(context: AudioContext): AudioBuffer {
  const length = context.sampleRate * 3;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.5 + white * 0.15;
  }
  return buffer;
}

export function stopAmbient(): void {
  if (lfoTimer !== null) {
    window.clearInterval(lfoTimer);
    lfoTimer = null;
  }
  try {
    source?.stop();
  } catch {
    /* ignore */
  }
  source = null;
  for (const node of nodes) {
    try {
      (node as unknown as { disconnect: () => void }).disconnect();
    } catch {
      /* ignore */
    }
  }
  nodes = [];
  masterGain = null;
  currentId = "off";
}

export function startAmbient(id: AmbientId, volume: number): void {
  if (id === currentId) {
    if (masterGain) {
      masterGain.gain.value = Math.max(0, Math.min(1, volume)) * 0.5;
    }
    return;
  }
  stopAmbient();
  if (id === "off") return;
  const context = ensureContext();
  if (!context) return;
  void context.resume().catch(() => undefined);
  const preset = PRESETS[id];
  const gain = context.createGain();
  const vol = Math.max(0, Math.min(1, volume)) * 0.5;
  gain.gain.value = vol;
  const filter = context.createBiquadFilter();
  filter.type = preset.filter;
  filter.frequency.value = preset.freq;
  filter.Q.value = preset.q;
  const bufferSource = context.createBufferSource();
  bufferSource.buffer = makeNoiseBuffer(context);
  bufferSource.loop = true;
  bufferSource.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  bufferSource.start();
  source = bufferSource;
  masterGain = gain;
  nodes = [filter, gain];

  const lfoHz = preset.lfoHz;
  const lfoDepth = preset.lfoDepth;
  if (lfoHz && lfoDepth) {
    const t0 = performance.now();
    let lastTick = t0;
    lfoTimer = window.setInterval(() => {
      if (!masterGain) return;
      const now = performance.now();
      if (now - lastTick < 80) return;
      lastTick = now;
      const t = (now - t0) / 1000;
      const wave = Math.sin(t * Math.PI * 2 * lfoHz) * 0.5 + 0.5;
      gain.gain.value = vol * (1 - lfoDepth + lfoDepth * 2 * wave);
      filter.frequency.value = preset.freq * (0.9 + 0.2 * wave);
    }, 90);
  }
  currentId = id;
}
