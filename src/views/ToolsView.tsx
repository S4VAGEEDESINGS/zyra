import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Globe2,
  Clock,
  Timer as TimerIcon,
  KeyRound,
  ArrowLeftRight,
  Type,
  Monitor,
  Wrench,
  Copy,
  Play,
  Pause,
  RotateCcw,
  Flag,
  RefreshCw,
  Palette,
  FileText,
  Image as ImageIcon,
  Download,
  Trash2,
  Save,
} from "lucide-react";
import { useT } from "../lib/i18n";
import { formatTimer } from "../lib/date";
import { sendNotification, playChime } from "../lib/notify";
import { useUiStore } from "../stores/uiStore";
import { useSettingsStore } from "../stores/settingsStore";
import { Button, PageHeader, Toggle } from "../components/ui";

const TOOLS = [
  { id: "calculator", icon: Calculator, label: "tools.calculator" },
  { id: "worldclock", icon: Globe2, label: "tools.worldClock" },
  { id: "stopwatch", icon: Clock, label: "tools.stopwatch" },
  { id: "timer", icon: TimerIcon, label: "tools.timer" },
  { id: "password", icon: KeyRound, label: "tools.passwordGenerator" },
  { id: "converter", icon: ArrowLeftRight, label: "tools.unitConverter" },
  { id: "colorpicker", icon: Palette, label: "tools.colorPicker" },
  { id: "markdown", icon: FileText, label: "tools.markdown" },
  { id: "imageeditor", icon: ImageIcon, label: "tools.imageEditor" },
  { id: "text", icon: Type, label: "tools.textCounter" },
  { id: "system", icon: Monitor, label: "tools.systemInfo" },
] as const;

type ToolId = (typeof TOOLS)[number]["id"];

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

export function ToolsView() {
  const t = useT();
  const [active, setActive] = useState<ToolId>("calculator");

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Wrench size={20} />} title={t("tools.title")} subtitle={t("tools.subtitle")} />
      <div className="mb-5 flex flex-wrap gap-2">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActive(tool.id)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                active === tool.id
                  ? "border-accent/40 bg-accent/15 text-accent"
                  : "border-white/[0.085] bg-surface text-muted hover:bg-hover hover:text-content"
              }`}
            >
              <Icon size={15} /> {t(tool.label)}
            </button>
          );
        })}
      </div>

      <div className="mx-auto max-w-2xl">
        {active === "calculator" && <CalculatorTool />}
        {active === "worldclock" && <WorldClockTool />}
        {active === "stopwatch" && <StopwatchTool />}
        {active === "timer" && <TimerTool />}
        {active === "password" && <PasswordTool />}
        {active === "converter" && <ConverterTool />}
        {active === "colorpicker" && <ColorPickerTool />}
        {active === "markdown" && <MarkdownTool />}
        {active === "imageeditor" && <ImageEditorTool />}
        {active === "text" && <TextTool />}
        {active === "system" && <SystemTool />}
      </div>
    </div>
  );
}

/* --------------------------------- Calculator -------------------------------- */

interface CalcEntry {
  expr: string;
  result: string;
}

function CalculatorTool() {
  const t = useT();
  const [expr, setExpr] = useState("");
  const [history, setHistory] = useState<CalcEntry[]>([]);
  const [memory, setMemory] = useState(0);

  const compute = (raw: string): string => {
    const sanitized = raw.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    if (!/^[0-9+\-*/(). %]+$/.test(sanitized)) throw new Error("bad");
    const result = Function(`"use strict"; return (${sanitized});`)() as unknown;
    if (typeof result !== "number" || !Number.isFinite(result)) throw new Error("bad");
    return String(Number(result.toFixed(10)));
  };

  const evaluate = () => {
    if (!expr) return;
    try {
      const value = compute(expr);
      setHistory([{ expr, result: value }, ...history].slice(0, 20));
      setExpr(value);
    } catch {
      setExpr(t("common.error"));
    }
  };

  const unary = (fn: (n: number) => number) => {
    try {
      const n = expr ? Number(compute(expr)) : 0;
      if (!Number.isFinite(n)) throw new Error("bad");
      setExpr(String(Number(fn(n).toFixed(10))));
    } catch {
      setExpr(t("common.error"));
    }
  };

  const currentNumber = () => {
    try {
      return expr ? Number(compute(expr)) : 0;
    } catch {
      return 0;
    }
  };

  const keys: string[] = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "(", ")"];
  const append = (k: string) => setExpr((prev) => (prev === t("common.error") ? k : prev + k));

  return (
    <div className="card p-5">
      <input
        value={expr}
        onChange={(e) => setExpr(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") evaluate();
          if (e.key === "Escape") setExpr("");
        }}
        placeholder="0"
        className="input mb-3 py-4 text-right text-2xl font-medium"
      />

      <div className="mb-3 grid grid-cols-5 gap-2">
        <button type="button" onClick={() => setExpr("")} className="rounded-lg bg-red-600/15 py-2 text-xs font-medium text-red-400 transition hover:bg-red-600/25">
          C
        </button>
        <button type="button" onClick={() => setExpr((p) => p.slice(0, -1))} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          ⌫
        </button>
        <button type="button" onClick={() => unary((n) => Math.sqrt(n))} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          √
        </button>
        <button type="button" onClick={() => unary((n) => n * n)} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          x²
        </button>
        <button type="button" onClick={() => unary((n) => -n)} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          ±
        </button>
        <button type="button" onClick={() => append("%")} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          %
        </button>
        <button type="button" onClick={() => unary((n) => 1 / n)} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          1/x
        </button>
        <button type="button" title={t("tools.memClear")} onClick={() => setMemory(0)} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          {t("tools.memClear")}
        </button>
        <button type="button" title={t("tools.memRecall")} onClick={() => setExpr(String(memory))} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          {t("tools.memRecall")}
        </button>
        <button type="button" title={t("tools.calcMemory")} onClick={() => setMemory(currentNumber())} className="rounded-lg bg-white/[0.07] py-2 text-xs font-medium transition hover:bg-white/[0.12]">
          {t("tools.memPlus")}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => append(k)}
            className="rounded-[10px] border border-white/[0.07] bg-white/[0.055] py-3 text-sm font-medium transition hover:border-white/[0.15] hover:bg-white/[0.1] active:scale-95"
          >
            {k}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={evaluate}
        className="btn-primary mt-2 h-11 w-full text-sm font-semibold"
      >
        =
      </button>

      {history.length > 0 && (
        <div className="mt-4 border-t border-white/[0.08] pt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="label mb-0">{t("tools.history")}</span>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="text-[11px] text-muted transition hover:text-red-400"
            >
              {t("common.clear")}
            </button>
          </div>
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {history.map((item, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setExpr(item.result)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-white/[0.06]"
              >
                <span className="truncate text-muted">{item.expr} =</span>
                <span className="ml-2 shrink-0 font-medium tabular-nums">{item.result}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
/* --------------------------------- World clock -------------------------------- */

const CITIES = [
  { name: "Madrid", tz: "Europe/Madrid" },
  { name: "London", tz: "Europe/London" },
  { name: "New York", tz: "America/New_York" },
  { name: "Los Angeles", tz: "America/Los_Angeles" },
  { name: "Mexico City", tz: "America/Mexico_City" },
  { name: "Bogotá", tz: "America/Bogota" },
  { name: "Buenos Aires", tz: "America/Argentina/Buenos_Aires" },
  { name: "Tokyo", tz: "Asia/Tokyo" },
  { name: "Dubai", tz: "Asia/Dubai" },
  { name: "Sydney", tz: "Australia/Sydney" },
];

function WorldClockTool() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="card grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
      {CITIES.map((city) => {
        const time = now.toLocaleTimeString("en-GB", {
          timeZone: city.tz,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        const date = now.toLocaleDateString(undefined, {
          timeZone: city.tz,
          weekday: "short",
          day: "numeric",
          month: "short",
        });
        return (
          <div key={city.tz} className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.05] px-4 py-3">
            <div>
              <p className="text-sm font-medium">{city.name}</p>
              <p className="text-[11px] text-muted">{date}</p>
            </div>
            <p className="text-xl font-semibold tabular-nums">{time}</p>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------- Stopwatch --------------------------------- */

function StopwatchTool() {
  const t = useT();
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  const lastTick = useRef<number>(0);

  useEffect(() => {
    if (!running) return;
    lastTick.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = now - lastTick.current;
      lastTick.current = now;
      setElapsed((e) => e + delta);
    }, 33);
    return () => window.clearInterval(id);
  }, [running]);

  const format = (ms: number) => {
    const total = Math.floor(ms / 10);
    const cs = total % 100;
    const s = Math.floor(total / 100) % 60;
    const m = Math.floor(total / 6000);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  };

  return (
    <div className="card flex flex-col items-center p-6">
      <p className="mb-6 text-6xl font-semibold tabular-nums tracking-tight">{format(elapsed)}</p>
      <div className="flex items-center gap-2">
        <Button
          icon={running ? <Pause size={15} /> : <Play size={15} />}
          onClick={() => setRunning((r) => !r)}
          className="min-w-[110px]"
        >
          {running ? t("tools.pause") : t("tools.start")}
        </Button>
        <Button
          variant="outline"
          icon={<Flag size={15} />}
          disabled={!running && elapsed === 0}
          onClick={() => setLaps((l) => [elapsed, ...l])}
        >
          {t("tools.lap")}
        </Button>
        <Button
          variant="outline"
          icon={<RotateCcw size={15} />}
          onClick={() => {
            setRunning(false);
            setElapsed(0);
            setLaps([]);
          }}
        >
          {t("tools.reset")}
        </Button>
      </div>
      {laps.length > 0 && (
        <div className="mt-6 max-h-56 w-full max-w-xs space-y-1 overflow-y-auto">
          {laps.map((lap, idx) => (
            <div key={idx} className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.05] px-3 py-1.5 text-xs">
              <span className="text-muted">
                {t("tools.laps")} {laps.length - idx}
              </span>
              <span className="tabular-nums">{format(lap)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------ Timer ----------------------------------- */

function TimerTool() {
  const t = useT();
  const toast = useUiStore((s) => s.toast);
  const [minutes, setMinutes] = useState("5");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [activeSeconds, setActiveSeconds] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          const title = t("tools.timerDone");
          if (useSettingsStore.getState().settings.notifications) {
            void sendNotification(title, "");
          }
          if (useSettingsStore.getState().settings.soundsEnabled) playChime("success");
          toast(title, "success");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, t, toast]);

  const start = () => {
    if (secondsLeft === 0) {
      const mins = Math.max(1, Number(minutes) || 1);
      const total = mins * 60;
      setActiveSeconds(total);
      setSecondsLeft(total);
    }
    setRunning(true);
  };

  const progress = activeSeconds > 0 ? secondsLeft / activeSeconds : 0;

  return (
    <div className="card flex flex-col items-center p-6">
      <p className="mb-4 text-6xl font-semibold tabular-nums tracking-tight">
        {formatTimer(secondsLeft)}
      </p>
      <div className="mb-5 h-1.5 w-56 overflow-hidden rounded-full bg-hover">
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <div className="mb-5 flex items-end gap-2">
        <div>
          <label className="label">{t("tools.minutesLabel")}</label>
          <input
            type="number"
            min={1}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            disabled={running || secondsLeft > 0}
            className="input w-24"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          icon={running ? <Pause size={15} /> : <Play size={15} />}
          onClick={() => (running ? setRunning(false) : start())}
          className="min-w-[110px]"
        >
          {running ? t("tools.pause") : secondsLeft > 0 ? t("focus.resume") : t("tools.start")}
        </Button>
        <Button
          variant="outline"
          icon={<RotateCcw size={15} />}
          onClick={() => {
            setRunning(false);
            setSecondsLeft(0);
            setActiveSeconds(0);
          }}
        >
          {t("tools.reset")}
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------- Password generator ----------------------------- */

function PasswordTool() {
  const t = useT();
  const toast = useUiStore((s) => s.toast);
  const [length, setLength] = useState(16);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [password, setPassword] = useState("");

  const generate = () => {
    let chars = "";
    if (upper) chars += "ABCDEFGHJKLMNPQRSTUVWXYZ";
    if (lower) chars += "abcdefghijkmnopqrstuvwxyz";
    if (numbers) chars += "23456789";
    if (symbols) chars += "!@#$%^&*()-_=+[]{};:,.?";
    if (!chars) {
      setPassword("");
      return;
    }
    const values = new Uint32Array(length);
    crypto.getRandomValues(values);
    let result = "";
    for (let i = 0; i < length; i++) result += chars[values[i] % chars.length];
    setPassword(result);
  };

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length, upper, lower, numbers, symbols]);

  return (
    <div className="card space-y-5 p-5">
      <div className="flex items-center gap-2 rounded-xl bg-base px-4 py-3">
        <code className="min-w-0 flex-1 break-all font-mono text-lg">{password || "—"}</code>
        <Button
          variant="outline"
          icon={<Copy size={14} />}
          onClick={async () => {
            if (password && (await copyText(password))) toast(t("toast.copied"), "success");
          }}
        >
          {t("common.copy")}
        </Button>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-muted">{t("tools.length")}</span>
          <span className="font-medium">{length}</span>
        </div>
        <input
          type="range"
          min={8}
          max={64}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
          className="w-full accent-[rgb(var(--c-accent))]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: t("tools.uppercase"), value: upper, set: setUpper },
          { label: t("tools.lowercase"), value: lower, set: setLower },
          { label: t("tools.numbers"), value: numbers, set: setNumbers },
          { label: t("tools.symbols"), value: symbols, set: setSymbols },
        ].map((opt) => (
          <div key={opt.label} className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.05] px-3 py-2.5">
            <span className="text-sm">{opt.label}</span>
            <Toggle checked={opt.value} onChange={opt.set} label={opt.label} />
          </div>
        ))}
      </div>
      <Button icon={<RefreshCw size={15} />} onClick={generate}>
        {t("tools.generate")}
      </Button>
    </div>
  );
}

/* -------------------------------- Unit converter -------------------------------- */

type UnitCategory = "length" | "weight" | "temperature";

interface UnitDef {
  id: string;
  label: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

const UNIT_CATEGORIES: Record<UnitCategory, UnitDef[]> = {
  length: [
    { id: "km", label: "Kilometers", toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: "m", label: "Meters", toBase: (v) => v, fromBase: (v) => v },
    { id: "mi", label: "Miles", toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
    { id: "ft", label: "Feet", toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
    { id: "in", label: "Inches", toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
  ],
  weight: [
    { id: "kg", label: "Kilograms", toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: "g", label: "Grams", toBase: (v) => v, fromBase: (v) => v },
    { id: "lb", label: "Pounds", toBase: (v) => v * 453.59237, fromBase: (v) => v / 453.59237 },
    { id: "oz", label: "Ounces", toBase: (v) => v * 28.349523125, fromBase: (v) => v / 28.349523125 },
  ],
  temperature: [
    { id: "c", label: "Celsius", toBase: (v) => v, fromBase: (v) => v },
    { id: "f", label: "Fahrenheit", toBase: (v) => (v - 32) * (5 / 9), fromBase: (v) => v * (9 / 5) + 32 },
    { id: "k", label: "Kelvin", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
  ],
};

function ConverterTool() {
  const t = useT();
  const [category, setCategory] = useState<UnitCategory>("length");
  const [value, setValue] = useState("1");
  const [from, setFrom] = useState("km");
  const [to, setTo] = useState("mi");

  const units = UNIT_CATEGORIES[category];

  const result = useMemo(() => {
    const num = Number(value);
    if (!Number.isFinite(num)) return "—";
    const fromUnit = units.find((u) => u.id === from) ?? units[0];
    const toUnit = units.find((u) => u.id === to) ?? units[1] ?? units[0];
    const base = fromUnit.toBase(num);
    const converted = toUnit.fromBase(base);
    return String(Number(converted.toPrecision(10)));
  }, [value, from, to, units]);

  const changeCategory = (cat: UnitCategory) => {
    setCategory(cat);
    const list = UNIT_CATEGORIES[cat];
    setFrom(list[0].id);
    setTo((list[1] ?? list[0]).id);
  };

  return (
    <div className="card space-y-4 p-5">
      <div className="flex gap-2">
        {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => changeCategory(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
              category === cat ? "bg-accent/15 text-accent" : "text-muted hover:bg-hover"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        <div>
          <label className="label">{t("goals.current")}</label>
          <input value={value} onChange={(e) => setValue(e.target.value)} className="input" />
          <select value={from} onChange={(e) => setFrom(e.target.value)} className="input mt-2">
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
        <Button
          variant="outline"
          className="mb-0.5"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
        >
          <ArrowLeftRight size={15} />
        </Button>
        <div>
          <label className="label">{t("common.result")}</label>
          <input readOnly value={result} className="input font-semibold" />
          <select value={to} onChange={(e) => setTo(e.target.value)} className="input mt-2">
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- Text counter --------------------------------- */

function TextTool() {
  const t = useT();
  const [text, setText] = useState("");
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const sentences = text.trim() ? text.split(/[.!?]+/).filter((s) => s.trim()).length : 0;
  const lines = text ? text.split("\n").length : 0;

  const stats = [
    { label: t("tools.words"), value: words },
    { label: t("tools.characters"), value: chars },
    { label: t("tools.sentences"), value: sentences },
    { label: t("tools.lines"), value: lines },
  ];

  return (
    <div className="card space-y-4 p-5">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("tools.textPlaceholder")}
        rows={8}
        className="input resize-none"
      />
      <div className="grid grid-cols-4 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/[0.07] bg-white/[0.05] p-3 text-center">
            <p className="text-xl font-semibold">{stat.value}</p>
            <p className="mt-1 text-[11px] text-muted">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------- System info --------------------------------- */

function SystemTool() {
  const t = useT();
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const nav = navigator as Navigator & { deviceMemory?: number };
  const rows = [
    { label: t("tools.platform"), value: nav.platform || "—" },
    { label: t("tools.browser"), value: nav.userAgent.split(" ").slice(-2).join(" ") },
    { label: t("tools.language"), value: nav.language },
    { label: t("tools.timezone"), value: Intl.DateTimeFormat().resolvedOptions().timeZone },
    { label: t("tools.screen"), value: `${window.screen.width} × ${window.screen.height}` },
    { label: t("tools.cores"), value: String(nav.hardwareConcurrency ?? "—") },
    { label: t("tools.memory"), value: nav.deviceMemory ? `${nav.deviceMemory} GB` : "—" },
    { label: t("tools.connection"), value: online ? t("tools.online") : t("tools.offline") },
  ];

  return (
    <div className="card divide-y divide-white/[0.07] p-2">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-4 px-3 py-3 text-sm">
          <span className="text-muted">{row.label}</span>
          <span className="truncate text-right font-medium">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------- Color picker ------------------------------ */

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

function hexToHsl(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

function hexToRgbStringFromHex(hex: string): string {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return `rgb(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255})`;
}

function ColorPickerTool() {
  const t = useT();
  const toast = useUiStore((s) => s.toast);
  const [h, setH] = useState(0);
  const [s, setS] = useState(84);
  const [l, setL] = useState(60);
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("zyra:savedColors");
      if (raw) return JSON.parse(raw) as string[];
    } catch {
      /* ignore */
    }
    return ["#ef4444", "#3b82f6", "#22c55e", "#f97316"];
  });
  const hex = hslToHex(h, s, l);
  const rgb = hexToRgbStringFromHex(hex);
  const hsl = `hsl(${h}, ${s}%, ${l}%)`;

  const persist = (next: string[]) => {
    setSaved(next);
    try {
      localStorage.setItem("zyra:savedColors", JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const copy = async (value: string) => {
    if (await copyText(value)) toast(t("toast.copied"), "success");
  };

  return (
    <div className="card space-y-4 p-5">
      <div className="mb-4 h-28 rounded-[14px] border border-white/[0.12]" style={{ backgroundColor: hex }} />
      <div className="space-y-3">
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>{t("tools.hue")}</span>
            <span>{h}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            value={h}
            onChange={(e) => setH(Number(e.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-full"
            style={{ background: "linear-gradient(90deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)" }}
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>{t("tools.saturation")}</span>
            <span>{s}%</span>
          </div>
          <input type="range" min={0} max={100} value={s} onChange={(e) => setS(Number(e.target.value))} className="w-full accent-[rgb(var(--c-accent))]" />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>{t("tools.lightness")}</span>
            <span>{l}%</span>
          </div>
          <input type="range" min={0} max={100} value={l} onChange={(e) => setL(Number(e.target.value))} className="w-full accent-[rgb(var(--c-accent))]" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {[
          ["HEX", hex.toUpperCase()],
          ["RGB", rgb],
          ["HSL", hsl],
        ].map(([label, value]) => (
          <button
            key={label}
            type="button"
            onClick={() => void copy(value)}
            title={t("tools.clickToCopy")}
            className="rounded-[12px] border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-left transition hover:border-white/[0.18] hover:bg-white/[0.08]"
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</span>
            <span className="mt-0.5 flex items-center justify-between gap-2 font-mono text-xs">
              <span className="truncate">{value}</span>
              <Copy size={12} className="shrink-0 text-muted" />
            </span>
          </button>
        ))}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">{t("tools.savedColors")}</span>
          <Button
            variant="outline"
            icon={<Save size={13} />}
            className="!px-2.5 !py-1 text-xs"
            onClick={() => {
              if (saved.includes(hex)) return;
              persist([hex, ...saved].slice(0, 16));
              toast(t("toast.saved"), "success");
            }}
          >
            {t("tools.saveColor")}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {saved.map((c) => (
            <div key={c} className="group relative">
              <button
                type="button"
                onClick={() => {
                  const [nh, ns, nl] = hexToHsl(c);
                  setH(nh);
                  setS(ns);
                  setL(nl);
                }}
                title={c}
                className="h-9 w-9 rounded-full border border-white/20 transition hover:scale-110"
                style={{ backgroundColor: c }}
              />
              <button
                type="button"
                aria-label={t("common.delete")}
                onClick={() => persist(saved.filter((x) => x !== c))}
                className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition hover:bg-red-500 group-hover:opacity-100"
              >
                <Trash2 size={9} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- Markdown -------------------------------- */

function renderMarkdown(md: string): string {
  let html = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  html = html.replace(/```([\s\S]*?)```/g, (_m, code: string) => `<pre class="my-2 overflow-x-auto rounded-lg bg-black/30 p-3 text-xs"><code>${code.trim()}</code></pre>`);
  html = html.replace(/`([^`]+)`/g, '<code class="rounded bg-white/[0.1] px-1 py-0.5 text-xs">$1</code>');
  html = html.replace(/^### (.*)$/gm, "<h3>$1</h3>");
  html = html.replace(/^## (.*)$/gm, "<h2>$1</h2>");
  html = html.replace(/^# (.*)$/gm, "<h1>$1</h1>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  html = html.replace(/~~([^~]+)~~/g, "<s>$1</s>");
  html = html.replace(/^&gt; (.*)$/gm, '<blockquote class="border-l-2 border-white/20 pl-3 text-muted">$1</blockquote>');
  html = html.replace(/^(\s*)[-*] (.*)$/gm, "$1• $2");
  html = html.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" class="text-accent underline" target="_blank" rel="noreferrer">$1</a>');
  html = html.replace(/^---$/gm, "<hr class='my-3 border-white/15' />");
  html = html.replace(/\n/g, "<br />");
  return html;
}

function MarkdownTool() {
  const t = useT();
  const toast = useUiStore((s) => s.toast);
  const [text, setText] = useState(
    "# ZYRA Markdown\n\nEscribe **Markdown** aquí y mira la vista previa al instante.\n\n- Listas\n- Código `inline`\n- **Negrita** y *cursiva*\n\n> Una cita elegante\n\n```\nconst hola = \"mundo\";\n```",
  );
  const html = useMemo(() => renderMarkdown(text), [text]);

  const download = (content: string, ext: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zyra-note.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card space-y-3 p-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("tools.markdownPlaceholder")}
          rows={14}
          className="input resize-none font-mono text-xs leading-relaxed"
        />
        <div
          className="min-h-[280px] overflow-y-auto rounded-[12px] border border-white/[0.08] bg-white/[0.03] p-4 text-sm leading-relaxed [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-semibold"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>{text.length} chars</span>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={<Copy size={13} />} className="!px-2.5 !py-1.5 text-xs" onClick={async () => { if (await copyText(text)) toast(t("toast.copied"), "success"); }}>
            {t("common.copy")} MD
          </Button>
          <Button variant="outline" icon={<Copy size={13} />} className="!px-2.5 !py-1.5 text-xs" onClick={async () => { if (await copyText(html)) toast(t("toast.copied"), "success"); }}>
            {t("common.copy")} HTML
          </Button>
          <Button variant="outline" icon={<Download size={13} />} className="!px-2.5 !py-1.5 text-xs" onClick={() => { download(text, "md", "text/markdown"); toast(t("toast.exported"), "success"); }}>
            .md
          </Button>
          <Button variant="outline" icon={<Download size={13} />} className="!px-2.5 !py-1.5 text-xs" onClick={() => { download(html, "html", "text/html"); toast(t("toast.exported"), "success"); }}>
            .html
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Image editor ------------------------------ */

function ImageEditorTool() {
  const t = useT();
  const toast = useUiStore((s) => s.toast);
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(false);
  const [invert, setInvert] = useState(false);

  const draw = () => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale ? 100 : 0}%) invert(${invert ? 100 : 0}%)`;
    ctx.drawImage(img, 0, 0);
    ctx.filter = "none";
  };

  useEffect(() => {
    if (imgRef.current) draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brightness, contrast, grayscale, invert, imgSrc]);

  const loadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setImgSrc(src);
        window.setTimeout(draw, 30);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "zyra-edited.png";
    a.click();
    toast(t("toast.exported"), "success");
  };

  return (
    <div className="card space-y-4 p-5">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) loadFile(file);
          e.target.value = "";
        }}
      />
      {!imgSrc ? (
        <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-white/[0.12] py-12 text-center">
          <ImageIcon size={28} className="mb-2 text-muted/60" />
          <p className="text-sm text-muted">{t("tools.openImage")}</p>
          <Button className="mt-3" icon={<ImageIcon size={14} />} onClick={() => inputRef.current?.click()}>
            {t("tools.openImage")}
          </Button>
        </div>
      ) : (
        <>
          <div className="flex max-h-[320px] items-center justify-center overflow-auto rounded-[12px] border border-white/[0.08] bg-black/25 p-2">
            <canvas ref={canvasRef} className="max-h-[300px] max-w-full rounded-[8px]" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>{t("tools.brightness")}</span>
                <span>{brightness}%</span>
              </div>
              <input type="range" min={0} max={200} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-[rgb(var(--c-accent))]" />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>{t("tools.contrast")}</span>
                <span>{contrast}%</span>
              </div>
              <input type="range" min={0} max={200} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-[rgb(var(--c-accent))]" />
            </div>
            <div className="flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.035] px-3 py-2">
              <span className="text-xs">{t("tools.grayscale")}</span>
              <Toggle checked={grayscale} onChange={setGrayscale} label={t("tools.grayscale")} />
            </div>
            <div className="flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.035] px-3 py-2">
              <span className="text-xs">{t("tools.invert")}</span>
              <Toggle checked={invert} onChange={setInvert} label={t("tools.invert")} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={<Download size={14} />} onClick={download}>
              {t("tools.downloadPng")}
            </Button>
            <Button
              variant="outline"
              icon={<RotateCcw size={14} />}
              onClick={() => {
                setBrightness(100);
                setContrast(100);
                setGrayscale(false);
                setInvert(false);
              }}
            >
              {t("tools.resetImage")}
            </Button>
            <Button variant="outline" icon={<ImageIcon size={14} />} onClick={() => inputRef.current?.click()}>
              {t("tools.openImage")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
