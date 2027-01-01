import { useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent as ReactDragEvent } from "react";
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
  History,
  Sparkles,
  Sun,
  Moon,
  Hash,
  AlignLeft,
  List,
  Languages,
  Cpu,
  HardDrive,
  Wifi,
  WifiOff,
  Maximize2,
  Eye,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { useT, type TKey } from "../lib/i18n";
import { formatTimer } from "../lib/date";
import { sendNotification, playChime } from "../lib/notify";
import { useUiStore } from "../stores/uiStore";
import { useSettingsStore } from "../stores/settingsStore";
import { contrastText } from "../lib/themes";
import { Button, IconButton, Toggle } from "../components/ui";

type ToolId =
  | "calculator"
  | "worldclock"
  | "stopwatch"
  | "timer"
  | "password"
  | "converter"
  | "colorpicker"
  | "markdown"
  | "imageeditor"
  | "text"
  | "system";

interface ToolDef {
  id: ToolId;
  icon: LucideIcon;
  label: TKey;
  accent: string;
}

const TOOL_GROUPS: { label: TKey; items: ToolDef[] }[] = [
  {
    label: "tools.groupCalc",
    items: [
      { id: "calculator", icon: Calculator, label: "tools.calculator", accent: "#f87171" },
      { id: "converter", icon: ArrowLeftRight, label: "tools.unitConverter", accent: "#2dd4bf" },
    ],
  },
  {
    label: "tools.groupTime",
    items: [
      { id: "worldclock", icon: Globe2, label: "tools.worldClock", accent: "#38bdf8" },
      { id: "stopwatch", icon: Clock, label: "tools.stopwatch", accent: "#34d399" },
      { id: "timer", icon: TimerIcon, label: "tools.timer", accent: "#fb923c" },
    ],
  },
  {
    label: "tools.groupCreate",
    items: [
      { id: "password", icon: KeyRound, label: "tools.passwordGenerator", accent: "#a78bfa" },
      { id: "colorpicker", icon: Palette, label: "tools.colorPicker", accent: "#f472b6" },
      { id: "markdown", icon: FileText, label: "tools.markdown", accent: "#60a5fa" },
      { id: "imageeditor", icon: ImageIcon, label: "tools.imageEditor", accent: "#fbbf24" },
      { id: "text", icon: Type, label: "tools.textCounter", accent: "#94a3b8" },
    ],
  },
  {
    label: "tools.groupSystem",
    items: [{ id: "system", icon: Monitor, label: "tools.systemInfo", accent: "#22d3ee" }],
  },
];

const ALL_TOOLS = TOOL_GROUPS.flatMap((g) => g.items);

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
  const activeTool = ALL_TOOLS.find((tool) => tool.id === active) ?? ALL_TOOLS[0];
  const ActiveIcon = activeTool.icon;

  return (
    <div className="animate-fade-in flex h-full min-h-0 flex-col">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border border-accent/25 bg-gradient-to-br from-accent/25 via-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_20px_44px_-20px_rgb(var(--c-accent)/0.85)] sm:flex">
            <Wrench size={28} />
          </div>
          <div className="min-w-0">
            <h1 className="text-gradient text-4xl font-semibold leading-none tracking-tight sm:text-[42px]">
              {t("tools.title")}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                <Wrench size={11} />
                {t("tools.toolCount", { count: ALL_TOOLS.length })}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <Sparkles size={11} />
                {t("tools.worksOffline")}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">{t("tools.subtitle")}</p>
          </div>
        </div>
      </div>

      <div className="mb-3 flex gap-1.5 overflow-x-auto rounded-[16px] border border-white/[0.08] bg-white/[0.03] p-1.5 lg:hidden">
        {ALL_TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive = active === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActive(tool.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-[10px] px-3 py-2 text-[11.5px] font-medium transition ${
                isActive
                  ? "bg-accent accent-fg shadow-[0_8px_20px_-10px_rgb(var(--c-accent))]"
                  : "text-muted hover:bg-white/[0.06] hover:text-content"
              }`}
            >
              <Icon size={14} />
              {t(tool.label)}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 gap-4">
        <div className="card flex w-[226px] shrink-0 flex-col overflow-hidden max-lg:hidden">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
              <Wrench size={12} className="text-accent" />
              {t("tools.title")}
            </p>
            <span className="chip !px-2 !py-0 text-[10px]">{ALL_TOOLS.length}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {TOOL_GROUPS.map((group) => (
              <div key={group.label} className="mb-2 last:mb-0">
                <p className="px-2 pb-1 pt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted/45">
                  {t(group.label)}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((tool) => {
                    const Icon = tool.icon;
                    const isActive = active === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => setActive(tool.id)}
                        className={`flex w-full items-center gap-2.5 rounded-[11px] px-2 py-2 text-left text-[12.5px] font-medium transition ${
                          isActive
                            ? "bg-accent/[0.13] text-content shadow-[inset_0_0_0_1px_rgb(var(--c-accent)/0.25)]"
                            : "text-muted hover:bg-white/[0.05] hover:text-content"
                        }`}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] transition"
                          style={
                            isActive
                              ? {
                                  backgroundColor: tool.accent,
                                  color: "#0b0b10",
                                  boxShadow: `0 8px 18px -10px ${tool.accent}`,
                                }
                              : {
                                  backgroundColor: `${tool.accent}1c`,
                                  color: tool.accent,
                                }
                          }
                        >
                          <Icon size={15} />
                        </span>
                        <span className="min-w-0 flex-1 truncate">{t(tool.label)}</span>
                        {isActive && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: tool.accent,
                              boxShadow: `0 0 8px ${tool.accent}`,
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1 overflow-y-auto pb-2 pr-0.5">
          <div className="mx-auto max-w-4xl">
            <div className="mb-3 flex items-center gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]"
                style={{
                  backgroundColor: `${activeTool.accent}22`,
                  color: activeTool.accent,
                  boxShadow: `0 12px 26px -16px ${activeTool.accent}`,
                }}
              >
                <ActiveIcon size={20} />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold tracking-tight">
                  {t(activeTool.label)}
                </h2>
                <p className="text-[11px] text-muted">{t("tools.worksOffline")}</p>
              </div>
            </div>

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

  const errorText = t("common.error");

  const evaluate = () => {
    if (!expr) return;
    try {
      const value = compute(expr);
      setHistory([{ expr, result: value }, ...history].slice(0, 30));
      setExpr(value);
    } catch {
      setExpr(errorText);
    }
  };

  const unary = (fn: (n: number) => number) => {
    try {
      const n = expr && expr !== errorText ? Number(compute(expr)) : 0;
      if (!Number.isFinite(n)) throw new Error("bad");
      setExpr(String(Number(fn(n).toFixed(10))));
    } catch {
      setExpr(errorText);
    }
  };

  const currentNumber = () => {
    try {
      return expr && expr !== errorText ? Number(compute(expr)) : 0;
    } catch {
      return 0;
    }
  };

  const append = (k: string) => setExpr((prev) => (prev === errorText ? k : prev + k));

  const preview = (() => {
    if (!expr || expr === errorText) return "";
    try {
      return compute(expr);
    } catch {
      return "";
    }
  })();

  const sci: { label: string; title?: string; onClick: () => void }[] = [
    { label: "(", onClick: () => append("(") },
    { label: ")", onClick: () => append(")") },
    { label: "√", title: t("tools.sqrt"), onClick: () => unary((n) => Math.sqrt(n)) },
    { label: "x²", onClick: () => unary((n) => n * n) },
    { label: "1/x", onClick: () => unary((n) => 1 / n) },
    { label: t("tools.memClear"), onClick: () => setMemory(0) },
    { label: t("tools.memRecall"), onClick: () => setExpr(String(memory)) },
    { label: t("tools.memPlus"), title: t("tools.calcMemory"), onClick: () => setMemory(currentNumber()) },
  ];

  const mainKeys: {
    label: string;
    onClick: () => void;
    variant: "num" | "op" | "util" | "danger" | "equal";
  }[] = [
    { label: "C", variant: "danger", onClick: () => setExpr("") },
    { label: "⌫", variant: "util", onClick: () => setExpr((p) => (p === errorText ? "" : p.slice(0, -1))) },
    { label: "%", variant: "util", onClick: () => append("%") },
    { label: "÷", variant: "op", onClick: () => append("÷") },
    { label: "7", variant: "num", onClick: () => append("7") },
    { label: "8", variant: "num", onClick: () => append("8") },
    { label: "9", variant: "num", onClick: () => append("9") },
    { label: "×", variant: "op", onClick: () => append("×") },
    { label: "4", variant: "num", onClick: () => append("4") },
    { label: "5", variant: "num", onClick: () => append("5") },
    { label: "6", variant: "num", onClick: () => append("6") },
    { label: "−", variant: "op", onClick: () => append("−") },
    { label: "1", variant: "num", onClick: () => append("1") },
    { label: "2", variant: "num", onClick: () => append("2") },
    { label: "3", variant: "num", onClick: () => append("3") },
    { label: "+", variant: "op", onClick: () => append("+") },
    { label: "±", variant: "util", onClick: () => unary((n) => -n) },
    { label: "0", variant: "num", onClick: () => append("0") },
    { label: ".", variant: "num", onClick: () => append(".") },
    { label: "=", variant: "equal", onClick: evaluate },
  ];

  const keyClass: Record<string, string> = {
    num: "border-white/[0.07] bg-white/[0.055] text-base font-medium text-content hover:border-white/[0.16] hover:bg-white/[0.1]",
    op: "border-accent/25 bg-accent/[0.11] text-lg font-semibold text-accent hover:bg-accent/[0.2]",
    util: "border-white/[0.06] bg-white/[0.03] text-muted hover:bg-white/[0.08] hover:text-content",
    danger: "border-red-400/20 bg-red-500/[0.1] text-red-400 hover:bg-red-500/20",
    equal: "btn-primary !h-auto text-lg font-semibold",
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">
      <div className="card overflow-hidden">
        <div className="border-b border-white/[0.07] bg-gradient-to-br from-black/35 via-black/15 to-accent/[0.06] px-5 pb-4 pt-4">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/60">
            <span>{memory !== 0 ? `M = ${Number(memory.toFixed(10))}` : "\u00A0"}</span>
            <span className="truncate text-accent/80">
              {preview && preview !== expr ? `= ${preview}` : "\u00A0"}
            </span>
          </div>
          <input
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") evaluate();
              if (e.key === "Escape") setExpr("");
            }}
            placeholder="0"
            className={`w-full bg-transparent text-right text-3xl font-semibold tracking-tight tabular-nums outline-none placeholder:text-muted/25 sm:text-4xl ${
              expr === errorText ? "text-red-400" : "text-content"
            }`}
          />
        </div>

        <div className="space-y-3 p-4">
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {sci.map((item) => (
              <button
                key={item.label}
                type="button"
                title={item.title}
                onClick={item.onClick}
                className="h-8 rounded-[9px] border border-white/[0.06] bg-white/[0.03] text-[11px] font-semibold text-muted transition hover:border-white/[0.12] hover:bg-white/[0.08] hover:text-content active:scale-95"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {mainKeys.map((key) => (
              <button
                key={key.label}
                type="button"
                onClick={key.onClick}
                className={`h-12 select-none rounded-[12px] border transition active:scale-95 ${keyClass[key.variant]}`}
              >
                {key.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card flex max-h-[520px] flex-col p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
            <History size={13} className="text-accent" /> {t("tools.history")}
            {history.length > 0 && (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted">
                {history.length}
              </span>
            )}
          </p>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="text-[11px] font-medium text-muted transition hover:text-red-400"
            >
              {t("common.clear")}
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-[14px] border border-dashed border-white/[0.08] py-10 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] border border-white/[0.08] bg-white/[0.04] text-muted">
              <History size={18} />
            </div>
            <p className="text-xs text-muted">{t("tools.noHistory")}</p>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {history.map((item, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setExpr(item.result)}
                className="flex w-full flex-col gap-0.5 rounded-[11px] border border-white/[0.05] bg-white/[0.03] px-3 py-2 text-left transition hover:border-accent/30 hover:bg-accent/[0.07]"
              >
                <span className="truncate text-[11px] text-muted">{item.expr}</span>
                <span className="truncate text-right text-sm font-semibold tabular-nums text-content">
                  = {item.result}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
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

  const offsetFor = (tz: string, date: Date): string => {
    try {
      return (
        new Intl.DateTimeFormat("en-GB", { timeZone: tz, timeZoneName: "shortOffset" })
          .formatToParts(date)
          .find((p) => p.type === "timeZoneName")?.value ?? ""
      );
    } catch {
      return "";
    }
  };

  const hourFor = (tz: string, date: Date): number => {
    try {
      return Number(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: tz,
          hour: "2-digit",
          hourCycle: "h23",
        }).format(date),
      );
    } catch {
      return 12;
    }
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
        const hour = hourFor(city.tz, now);
        const isDay = hour >= 6 && hour < 20;
        const offset = offsetFor(city.tz, now);
        return (
          <div
            key={city.tz}
            className="group relative overflow-hidden rounded-[18px] border border-white/[0.08] bg-gradient-to-br from-white/[0.055] to-white/[0.015] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-white/[0.16] hover:shadow-[0_18px_34px_-24px_rgb(0_0_0/0.8)]"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl"
              style={{
                backgroundColor: isDay ? "rgba(251,191,36,0.16)" : "rgba(96,165,250,0.16)",
              }}
            />
            <div className="relative flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight">{city.name}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {date} · {offset}
                </p>
              </div>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${
                  isDay ? "bg-amber-400/15 text-amber-300" : "bg-sky-400/15 text-sky-300"
                }`}
              >
                {isDay ? <Sun size={15} /> : <Moon size={15} />}
              </span>
            </div>
            <div className="relative mt-3 flex items-baseline gap-1.5">
              <p className="text-[28px] font-semibold leading-none tabular-nums tracking-tight">
                {time.slice(0, 5)}
              </p>
              <p className="text-sm font-medium tabular-nums text-muted">{time.slice(5)}</p>
            </div>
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
    <div className="card relative overflow-hidden p-6 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 -translate-y-24 rounded-full bg-accent/15 blur-3xl"
      />
      <div className="relative flex flex-col items-center">
        <div className="relative mb-6 flex h-72 w-72 items-center justify-center rounded-full border border-white/[0.08] bg-[radial-gradient(circle_at_50%_0%,rgb(var(--c-accent)/0.18),transparent_62%)] shadow-[inset_0_1px_0_rgb(255_255_255/0.09),0_36px_70px_-36px_rgb(var(--c-accent)/0.55)]">
          <div aria-hidden className="absolute inset-3 rounded-full border border-white/[0.05]" />
          <div aria-hidden className="absolute inset-6 rounded-full border border-dashed border-white/[0.045]" />
          <div className="relative text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted/60">
              {t("tools.stopwatch")}
            </p>
            <p className="mt-1.5 text-5xl font-semibold tabular-nums tracking-tight text-gradient">
              {format(elapsed)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            icon={running ? <Pause size={16} /> : <Play size={16} />}
            onClick={() => setRunning((r) => !r)}
            className="h-12 min-w-[132px] rounded-full !px-6"
          >
            {running ? t("tools.pause") : t("tools.start")}
          </Button>
          <Button
            variant="outline"
            icon={<Flag size={15} />}
            disabled={!running && elapsed === 0}
            onClick={() => setLaps((l) => [elapsed, ...l])}
            className="h-12 rounded-full !px-5"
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
            className="h-12 rounded-full !px-5"
          >
            {t("tools.reset")}
          </Button>
        </div>

        {laps.length > 0 && (
          <div className="mt-7 w-full max-w-md">
            <p className="mb-2 flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
              <Flag size={12} className="text-accent" /> {t("tools.laps")} · {laps.length}
            </p>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
              {laps.map((lap, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between rounded-[12px] border px-3.5 py-2 text-xs ${
                    idx === 0
                      ? "border-accent/35 bg-accent/[0.08]"
                      : "border-white/[0.06] bg-white/[0.03]"
                  }`}
                >
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      idx === 0 ? "bg-accent/20 text-accent" : "bg-white/[0.06] text-muted"
                    }`}
                  >
                    #{laps.length - idx}
                  </span>
                  <span className="font-medium tabular-nums">{format(lap)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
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

  const locked = running || secondsLeft > 0;
  const progress = activeSeconds > 0 ? secondsLeft / activeSeconds : 0;
  const RADIUS = 104;
  const CIRC = 2 * Math.PI * RADIUS;

  const adjustMinutes = (delta: number) => {
    setMinutes((m) => String(Math.max(1, Math.min(180, (Number(m) || 1) + delta))));
  };

  return (
    <div className="card relative overflow-hidden p-6 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 -translate-y-24 rounded-full bg-accent/15 blur-3xl"
      />
      <div className="relative flex flex-col items-center">
        <div className="relative mb-5 h-[240px] w-[240px]">
          <svg viewBox="0 0 240 240" className="h-full w-full -rotate-90">
            <circle
              cx="120"
              cy="120"
              r={RADIUS}
              fill="none"
              stroke="rgb(255 255 255 / 0.07)"
              strokeWidth="10"
            />
            <circle
              cx="120"
              cy="120"
              r={RADIUS}
              fill="none"
              stroke="rgb(var(--c-accent))"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - progress)}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted/60">
              {t("tools.timer")}
            </span>
            <span className="mt-1 text-[42px] font-semibold tabular-nums leading-none tracking-tight">
              {formatTimer(secondsLeft)}
            </span>
          </div>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
          <div className="flex items-center gap-1 rounded-[12px] border border-white/[0.08] bg-white/[0.03] p-1">
            <button
              type="button"
              disabled={locked}
              onClick={() => adjustMinutes(-1)}
              className="h-8 w-8 rounded-[9px] text-muted transition hover:bg-white/[0.08] hover:text-content disabled:opacity-40"
            >
              −
            </button>
            <input
              type="number"
              min={1}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              disabled={locked}
              className="w-14 bg-transparent text-center text-sm font-semibold tabular-nums outline-none disabled:opacity-60"
            />
            <span className="pr-1 text-[11px] text-muted">{t("tools.minutesLabel")}</span>
            <button
              type="button"
              disabled={locked}
              onClick={() => adjustMinutes(1)}
              className="h-8 w-8 rounded-[9px] text-muted transition hover:bg-white/[0.08] hover:text-content disabled:opacity-40"
            >
              +
            </button>
          </div>
          {[1, 3, 5, 10, 15, 25].map((n) => (
            <button
              key={n}
              type="button"
              disabled={locked}
              onClick={() => setMinutes(String(n))}
              className={`rounded-[9px] border px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-40 ${
                minutes === String(n) && secondsLeft === 0
                  ? "border-accent/40 bg-accent/15 text-accent"
                  : "border-white/[0.07] bg-white/[0.03] text-muted hover:border-white/[0.15] hover:text-content"
              }`}
            >
              {n} min
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            icon={running ? <Pause size={16} /> : <Play size={16} />}
            onClick={() => (running ? setRunning(false) : start())}
            className="h-12 min-w-[132px] rounded-full !px-6"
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
            className="h-12 rounded-full !px-5"
          >
            {t("tools.reset")}
          </Button>
        </div>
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

  const variety = (upper ? 1 : 0) + (lower ? 1 : 0) + (numbers ? 1 : 0) + (symbols ? 1 : 0);
  const score = password
    ? Math.min(
        4,
        Math.max(
          1,
          (length >= 20 ? 2 : length >= 14 ? 1 : 0) + Math.min(2, Math.max(0, variety - 1)),
        ),
      )
    : 0;
  const strengthList: { key: TKey; color: string }[] = [
    { key: "tools.weak", color: "#f87171" },
    { key: "tools.fair", color: "#fbbf24" },
    { key: "tools.good", color: "#38bdf8" },
    { key: "tools.strong", color: "#34d399" },
  ];
  const strength = strengthList[Math.min(3, Math.max(0, score - 1))];

  return (
    <div className="space-y-4">
      <div className="card relative overflow-hidden p-5">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/10 blur-3xl"
        />
        <div className="relative mb-2 flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/70">
            <ShieldCheck size={12} className="text-accent" />
            {t("tools.passwordGenerator")}
          </p>
          <Button
            variant="outline"
            icon={<Copy size={13} />}
            className="!px-2.5 !py-1 text-[11px]"
            onClick={async () => {
              if (password && (await copyText(password))) toast(t("toast.copied"), "success");
            }}
          >
            {t("common.copy")}
          </Button>
        </div>
        <code className="relative block break-all font-mono text-[19px] leading-relaxed tracking-wide text-content sm:text-[22px]">
          {password || "—"}
        </code>
        <div className="relative mt-4 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i < score ? "" : "bg-white/[0.08]"
                }`}
                style={i < score ? { backgroundColor: strength.color } : undefined}
              />
            ))}
          </div>
          <span className="text-[11px] font-semibold" style={{ color: strength.color }}>
            {t(strength.key)}
          </span>
        </div>
      </div>

      <div className="card space-y-5 p-5">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-muted">{t("tools.length")}</span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-0.5 text-xs font-semibold tabular-nums">
              {length}
            </span>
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
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {[
            { label: t("tools.uppercase"), value: upper, set: setUpper },
            { label: t("tools.lowercase"), value: lower, set: setLower },
            { label: t("tools.numbers"), value: numbers, set: setNumbers },
            { label: t("tools.symbols"), value: symbols, set: setSymbols },
          ].map((opt) => (
            <div
              key={opt.label}
              className="flex items-center justify-between rounded-[13px] border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 transition hover:border-white/[0.14]"
            >
              <span className="text-sm">{opt.label}</span>
              <Toggle checked={opt.value} onChange={opt.set} label={opt.label} />
            </div>
          ))}
        </div>
        <Button icon={<RefreshCw size={15} />} onClick={generate} className="h-11 w-full">
          {t("tools.generate")}
        </Button>
      </div>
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

const CATEGORY_LABEL: Record<UnitCategory, TKey> = {
  length: "tools.catLength",
  weight: "tools.catWeight",
  temperature: "tools.catTemperature",
};

function ConverterTool() {
  const t = useT();
  const toast = useUiStore((s) => s.toast);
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

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="segmented">
          {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => changeCategory(cat)}
              className={`segmented-item !px-3.5 !py-2 text-[12px] ${
                category === cat ? "active active-accent" : ""
              }`}
            >
              {t(CATEGORY_LABEL[cat])}
            </button>
          ))}
        </div>
        <Button
          variant="outline"
          icon={<ArrowLeftRight size={14} />}
          onClick={swap}
          className="!px-3 !py-2 text-xs sm:hidden"
        >
          {t("tools.swap")}
        </Button>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
        <div className="rounded-[16px] border border-white/[0.08] bg-white/[0.03] p-4">
          <label className="label">{t("tools.from")}</label>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="0"
            className="w-full bg-transparent text-2xl font-semibold tracking-tight tabular-nums outline-none placeholder:text-muted/40"
          />
          <div className="mt-3 border-t border-white/[0.07] pt-3">
            <select
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="input !py-2 text-xs"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={swap}
          title={t("tools.swap")}
          className="mx-auto hidden h-10 w-10 items-center justify-center rounded-full bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)] transition hover:brightness-110 active:scale-95 sm:flex"
        >
          <ArrowLeftRight size={16} />
        </button>

        <div className="rounded-[16px] border border-accent/25 bg-gradient-to-br from-accent/[0.12] to-transparent p-4">
          <div className="flex items-center justify-between gap-2">
            <label className="label mb-0">{t("tools.to")}</label>
            <IconButton
              label={t("tools.clickToCopy")}
              onClick={async () => {
                if (result !== "—" && (await copyText(result))) toast(t("toast.copied"), "success");
              }}
              className="h-7 w-7"
            >
              <Copy size={12} />
            </IconButton>
          </div>
          <p className="min-h-[32px] break-all text-2xl font-semibold tracking-tight tabular-nums text-accent">
            {result}
          </p>
          <div className="mt-3 border-t border-white/[0.07] pt-3">
            <select
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="input !py-2 text-xs"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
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

  const stats: { label: string; value: number; icon: LucideIcon; color: string }[] = [
    { label: t("tools.words"), value: words, icon: Type, color: "#60a5fa" },
    { label: t("tools.characters"), value: chars, icon: Hash, color: "#34d399" },
    { label: t("tools.sentences"), value: sentences, icon: AlignLeft, color: "#fbbf24" },
    { label: t("tools.lines"), value: lines, icon: List, color: "#a78bfa" },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_268px]">
      <div className="card flex flex-col overflow-hidden">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("tools.textPlaceholder")}
          rows={15}
          className="min-h-[400px] flex-1 resize-none bg-transparent p-5 text-sm leading-[1.8] outline-none placeholder:text-muted/45"
        />
        <div className="flex items-center justify-between border-t border-white/[0.06] bg-black/[0.05] px-4 py-2 text-[10px] text-muted/70">
          <span className="tabular-nums">
            {chars} {t("tools.characters").toLowerCase()}
          </span>
          <button
            type="button"
            onClick={() => setText("")}
            disabled={!text}
            className="font-medium transition hover:text-content disabled:opacity-40"
          >
            {t("common.clear")}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 content-start gap-3 lg:grid-cols-1">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-[16px] border border-white/[0.08] bg-gradient-to-br from-white/[0.05] to-white/[0.015] p-4 transition hover:border-white/[0.16]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-[10px]"
                  style={{ backgroundColor: `${stat.color}1f`, color: stat.color }}
                >
                  <Icon size={15} />
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted/55">
                  {stat.label}
                </span>
              </div>
              <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight">
                {stat.value}
              </p>
            </div>
          );
        })}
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
  const rows: { label: string; value: string; icon: LucideIcon; color: string }[] = [
    { label: t("tools.platform"), value: nav.platform || "—", icon: Monitor, color: "#60a5fa" },
    {
      label: t("tools.browser"),
      value: nav.userAgent.split(" ").slice(-2).join(" "),
      icon: Globe2,
      color: "#38bdf8",
    },
    { label: t("tools.language"), value: nav.language, icon: Languages, color: "#a78bfa" },
    {
      label: t("tools.timezone"),
      value: Intl.DateTimeFormat().resolvedOptions().timeZone,
      icon: Clock,
      color: "#34d399",
    },
    {
      label: t("tools.screen"),
      value: `${window.screen.width} × ${window.screen.height}`,
      icon: Maximize2,
      color: "#fbbf24",
    },
    {
      label: t("tools.cores"),
      value: String(nav.hardwareConcurrency ?? "—"),
      icon: Cpu,
      color: "#f472b6",
    },
    {
      label: t("tools.memory"),
      value: nav.deviceMemory ? `${nav.deviceMemory} GB` : "—",
      icon: HardDrive,
      color: "#fb923c",
    },
    {
      label: t("tools.connection"),
      value: online ? t("tools.online") : t("tools.offline"),
      icon: online ? Wifi : WifiOff,
      color: online ? "#34d399" : "#f87171",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {rows.map((row) => {
        const Icon = row.icon;
        return (
          <div
            key={row.label}
            className="flex items-center gap-3 rounded-[15px] border border-white/[0.07] bg-gradient-to-br from-white/[0.045] to-white/[0.015] p-3.5 transition hover:border-white/[0.14]"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
              style={{ backgroundColor: `${row.color}1f`, color: row.color }}
            >
              <Icon size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/60">
                {row.label}
              </p>
              <p className="mt-0.5 truncate text-[13px] font-medium">
                {row.value}
              </p>
            </div>
          </div>
        );
      })}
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
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <div className="card space-y-5 p-5">
        <div
          className="relative h-40 overflow-hidden rounded-[18px] border border-white/[0.12] shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_20px_40px_-24px_rgb(0_0_0/0.7)]"
          style={{ backgroundColor: hex }}
        >
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/10"
          />
          <div
            className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3"
            style={{ color: contrastText(hex) }}
          >
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-70">
                HEX
              </p>
              <p className="mt-0.5 font-mono text-xl font-semibold tracking-wide">
                {hex.toUpperCase()}
              </p>
            </div>
            <button
              type="button"
              title={t("tools.clickToCopy")}
              onClick={() => void copy(hex)}
              className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/20 backdrop-blur transition hover:bg-white/30"
            >
              <Copy size={14} />
            </button>
          </div>
        </div>

        <div className="space-y-4 rounded-[16px] border border-white/[0.06] bg-white/[0.025] p-4">
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>{t("tools.hue")}</span>
              <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                {h}°
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              value={h}
              onChange={(e) => setH(Number(e.target.value))}
              className="range-fancy w-full cursor-pointer"
              style={{
                background:
                  "linear-gradient(90deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
              }}
            />
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>{t("tools.saturation")}</span>
              <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                {s}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={s}
              onChange={(e) => setS(Number(e.target.value))}
              className="range-fancy w-full cursor-pointer"
              style={{
                background: `linear-gradient(90deg, hsl(${h}, 0%, ${l}%), hsl(${h}, 100%, ${l}%))`,
              }}
            />
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>{t("tools.lightness")}</span>
              <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                {l}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={l}
              onChange={(e) => setL(Number(e.target.value))}
              className="range-fancy w-full cursor-pointer"
              style={{
                background: `linear-gradient(90deg, #000, hsl(${h}, ${s}%, 50%), #fff)`,
              }}
            />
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
              className="rounded-[12px] border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-accent/35 hover:bg-white/[0.07]"
            >
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">
                {label}
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-2 font-mono text-xs">
                <span className="truncate">{value}</span>
                <Copy size={12} className="shrink-0 text-muted" />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="card flex flex-col p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
            <Palette size={13} className="text-accent" /> {t("tools.savedColors")}
          </p>
          <Button
            variant="outline"
            icon={<Save size={13} />}
            className="!px-2.5 !py-1 text-[11px]"
            onClick={() => {
              if (saved.includes(hex)) return;
              persist([hex, ...saved].slice(0, 16));
              toast(t("toast.saved"), "success");
            }}
          >
            {t("tools.saveColor")}
          </Button>
        </div>
        <div className="grid grid-cols-5 gap-2.5">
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
                className="h-9 w-full rounded-[11px] border border-white/20 shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_6px_14px_-8px_rgb(0_0_0/0.7)] transition hover:-translate-y-0.5 hover:scale-105"
                style={{ backgroundColor: c }}
              />
              <button
                type="button"
                aria-label={t("common.delete")}
                onClick={() => persist(saved.filter((x) => x !== c))}
                className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-black/75 text-white opacity-0 transition hover:bg-red-500 group-hover:opacity-100"
              >
                <Trash2 size={9} />
              </button>
            </div>
          ))}
        </div>
        <p className="mt-4 rounded-[12px] border border-dashed border-white/[0.08] px-3 py-2.5 text-[11px] leading-relaxed text-muted/70">
          {t("tools.clickToCopy")}
        </p>
      </div>
    </div>
  );
}

/* --------------------------------- Markdown -------------------------------- */

function renderMarkdown(md: string): string {
  let html = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  html = html.replace(
    /```([\s\S]*?)```/g,
    (_m, code: string) =>
      `<pre class="my-2 overflow-x-auto rounded-lg bg-black/30 p-3 text-xs"><code>${code.trim()}</code></pre>`,
  );
  html = html.replace(
    /`([^`]+)`/g,
    '<code class="rounded bg-white/[0.1] px-1 py-0.5 text-xs">$1</code>',
  );
  html = html.replace(/^### (.*)$/gm, "<h3>$1</h3>");
  html = html.replace(/^## (.*)$/gm, "<h2>$1</h2>");
  html = html.replace(/^# (.*)$/gm, "<h1>$1</h1>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  html = html.replace(/~~([^~]+)~~/g, "<s>$1</s>");
  html = html.replace(
    /^&gt; (.*)$/gm,
    '<blockquote class="border-l-2 border-white/20 pl-3 text-muted">$1</blockquote>',
  );
  html = html.replace(/^(\s*)[-*] (.*)$/gm, "$1• $2");
  html = html.replace(
    /\[([^\]]+)\]\((https?:[^\s)"'<>]+)\)/g,
    '<a href="$2" class="text-accent underline" target="_blank" rel="noopener noreferrer">$1</a>',
  );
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
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="card flex min-h-[420px] flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted/70">
            <FileText size={13} className="text-accent" /> Markdown
          </p>
          <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted">
            {text.length} chars
          </span>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("tools.markdownPlaceholder")}
          className="flex-1 resize-none bg-transparent p-4 font-mono text-[12.5px] leading-relaxed outline-none placeholder:text-muted/45"
        />
      </div>

      <div className="card flex min-h-[420px] flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted/70">
            <Eye size={13} className="text-accent" /> {t("tools.preview")}
          </p>
          <div className="flex items-center gap-0.5">
            <IconButton
              label={`${t("common.copy")} MD`}
              onClick={async () => {
                if (await copyText(text)) toast(t("toast.copied"), "success");
              }}
            >
              <Copy size={14} />
            </IconButton>
            <IconButton
              label={`${t("common.copy")} HTML`}
              onClick={async () => {
                if (await copyText(html)) toast(t("toast.copied"), "success");
              }}
            >
              <Copy size={14} />
            </IconButton>
            <IconButton
              label={t("common.export") + " .md"}
              onClick={() => {
                download(text, "md", "text/markdown");
                toast(t("toast.exported"), "success");
              }}
            >
              <Download size={14} />
            </IconButton>
            <IconButton
              label={t("common.export") + " .html"}
              onClick={() => {
                download(html, "html", "text/html");
                toast(t("toast.exported"), "success");
              }}
            >
              <Download size={14} />
            </IconButton>
          </div>
        </div>
        <div
          className="flex-1 overflow-y-auto p-5 text-sm leading-relaxed [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-semibold"
          dangerouslySetInnerHTML={{ __html: html }}
        />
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
  const [dragOver, setDragOver] = useState(false);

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
    if (!file.type.startsWith("image/")) return;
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

  const onDropImage = (e: ReactDragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  const checker =
    "linear-gradient(45deg, rgb(255 255 255 / 0.04) 25%, transparent 25%), linear-gradient(-45deg, rgb(255 255 255 / 0.04) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgb(255 255 255 / 0.04) 75%), linear-gradient(-45deg, transparent 75%, rgb(255 255 255 / 0.04) 75%)";

  return (
    <div className="space-y-4">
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
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDropImage}
          className={`flex flex-col items-center justify-center rounded-[18px] border border-dashed py-16 text-center transition ${
            dragOver
              ? "border-accent/65 bg-accent/[0.07]"
              : "border-white/[0.12] bg-white/[0.02]"
          }`}
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/[0.1] bg-white/[0.05] text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_14px_34px_-16px_rgb(var(--c-accent)/0.65)]">
            <ImageIcon size={24} />
          </div>
          <p className="text-sm font-medium">{t("tools.openImage")}</p>
          <p className="mt-1 text-xs text-muted">{t("tools.dropImage")}</p>
          <Button
            className="mt-4"
            icon={<ImageIcon size={14} />}
            onClick={() => inputRef.current?.click()}
          >
            {t("tools.openImage")}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDropImage}
            className={`card flex min-h-[320px] items-center justify-center overflow-hidden p-3 transition ${
              dragOver ? "border-accent/60" : ""
            }`}
          >
            <div
              className="flex max-h-[440px] w-full items-center justify-center overflow-auto rounded-[14px] border border-white/[0.06] p-3"
              style={{ backgroundImage: checker, backgroundSize: "20px 20px" }}
            >
              <canvas ref={canvasRef} className="max-h-[400px] max-w-full rounded-[8px]" />
            </div>
          </div>

          <div className="card space-y-4 p-4">
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex justify-between text-xs text-muted">
                  <span>{t("tools.brightness")}</span>
                  <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                    {brightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-[rgb(var(--c-accent))]"
                />
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-xs text-muted">
                  <span>{t("tools.contrast")}</span>
                  <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-2 py-0.5 font-medium tabular-nums">
                    {contrast}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-[rgb(var(--c-accent))]"
                />
              </div>
            </div>
            <div className="space-y-2 border-t border-white/[0.07] pt-4">
              <div className="flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.03] px-3 py-2">
                <span className="text-xs">{t("tools.grayscale")}</span>
                <Toggle checked={grayscale} onChange={setGrayscale} label={t("tools.grayscale")} />
              </div>
              <div className="flex items-center justify-between rounded-[12px] border border-white/[0.07] bg-white/[0.03] px-3 py-2">
                <span className="text-xs">{t("tools.invert")}</span>
                <Toggle checked={invert} onChange={setInvert} label={t("tools.invert")} />
              </div>
            </div>
            <div className="flex flex-col gap-2 border-t border-white/[0.07] pt-4">
              <Button icon={<Download size={14} />} onClick={download} className="h-10 w-full">
                {t("tools.downloadPng")}
              </Button>
              <Button
                variant="outline"
                icon={<RotateCcw size={14} />}
                className="w-full"
                onClick={() => {
                  setBrightness(100);
                  setContrast(100);
                  setGrayscale(false);
                  setInvert(false);
                }}
              >
                {t("tools.resetImage")}
              </Button>
              <Button
                variant="outline"
                icon={<ImageIcon size={14} />}
                className="w-full"
                onClick={() => inputRef.current?.click()}
              >
                {t("tools.openImage")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
