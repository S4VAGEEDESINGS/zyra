import { useEffect, useRef, useState } from "react";
import { CheckSquare, StickyNote, X, Plus, X as CloseIcon } from "lucide-react";
import { useT } from "../lib/i18n";
import { todayISO } from "../lib/date";
import { useUiStore, type QuickCaptureMode } from "../stores/uiStore";
import { createTask } from "../stores/taskStore";
import { createQuickNote, QUICK_NOTE_COLORS } from "../stores/noteStore";

export function QuickCaptureModal() {
  const t = useT();
  const mode = useUiStore((s) => s.quickCapture);
  const setMode = useUiStore((s) => s.setQuickCapture);
  const toast = useUiStore((s) => s.toast);
  const [localMode, setLocalMode] = useState<QuickCaptureMode>("task");
  const [text, setText] = useState("");
  const [dueToday, setDueToday] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const open = mode !== null;

  useEffect(() => {
    if (mode) {
      setLocalMode(mode);
      setText("");
      setDueToday(true);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setMode(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, setMode]);

  if (!open) return null;

  const save = async () => {
    const value = text.trim();
    if (!value) return;
    if (localMode === "task") {
      await createTask({
        title: value,
        dueDate: dueToday ? todayISO() : null,
        priority: "medium",
      });
    } else {
      const color = QUICK_NOTE_COLORS[Math.floor(Math.random() * QUICK_NOTE_COLORS.length)];
      await createQuickNote(value, color);
    }
    toast(t("quick.saved"), "success");
    setMode(null);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/45 p-4 pt-[15vh] backdrop-blur-[8px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setMode(null);
      }}
    >
      <div className="glass-strong w-full max-w-xl animate-scale-in overflow-hidden rounded-[24px]">
        <div className="flex items-center gap-2 px-4 pt-4">
          <div className="segmented">
            <button
              type="button"
              onClick={() => setLocalMode("task")}
              className={`segmented-item flex items-center gap-1.5 ${localMode === "task" ? "active active-accent" : ""}`}
            >
              <CheckSquare size={13} /> {t("dashboard.addTask")}
            </button>
            <button
              type="button"
              onClick={() => setLocalMode("note")}
              className={`segmented-item flex items-center gap-1.5 ${localMode === "note" ? "active active-accent" : ""}`}
            >
              <StickyNote size={13} /> {t("dashboard.addNote")}
            </button>
          </div>
          <span className="flex-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted/70">
            {t("quick.title")}
          </span>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => setMode(null)}
            className="icon-btn"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="flex items-center gap-3 px-5 py-4">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${
              localMode === "task" ? "bg-accent/15 text-accent" : "bg-amber-400/15 text-amber-300"
            }`}
          >
            {localMode === "task" ? <CheckSquare size={18} /> : <StickyNote size={18} />}
          </span>
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
            }}
            placeholder={
              localMode === "task" ? t("quick.taskPlaceholder") : t("quick.notePlaceholder")
            }
            className="min-w-0 flex-1 bg-transparent text-base text-content outline-none placeholder:text-muted/55"
          />
          <button
            type="button"
            onClick={() => void save()}
            disabled={!text.trim()}
            className="btn-primary h-9 w-9 rounded-full !px-0 disabled:opacity-40"
            aria-label={t("common.save")}
          >
            <Plus size={17} />
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.08] bg-black/10 px-5 py-2.5 text-[11px] text-muted/80">
          {localMode === "task" ? (
            <label className="flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={dueToday}
                onChange={(e) => setDueToday(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[rgb(var(--c-accent))]"
              />
              {t("quick.taskToday")}
            </label>
          ) : (
            <span>{t("nav.quickNotes")}</span>
          )}
          <span className="flex items-center gap-1.5">
            <kbd className="rounded-[5px] border border-white/[0.12] bg-white/[0.06] px-1.5 py-0.5 text-[10px]">
              Enter
            </kbd>
            {t("common.save")}
            <X size={11} className="ml-2 opacity-50" />
          </span>
        </div>
      </div>
    </div>
  );
}
