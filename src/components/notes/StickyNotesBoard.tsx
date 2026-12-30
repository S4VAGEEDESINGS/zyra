import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  Plus,
  StickyNote,
  Trash2,
  Pin,
  Star,
  Flame,
  CheckSquare,
  Clock,
  Check,
  X,
  Search,
} from "lucide-react";
import type { QuickNote, QuickNoteCheck } from "../../types";
import { useT, type TKey } from "../../lib/i18n";
import { formatTimeAgo, formatDateTimePrefs } from "../../lib/date";
import { newId } from "../../lib/ids";
import {
  useQuickNoteStore,
  createQuickNote,
  cleanupExpiredQuickNotes,
  QUICK_NOTE_COLORS,
} from "../../stores/noteStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useUiStore } from "../../stores/uiStore";
import { Button, ConfirmDialog, EmptyState, IconButton } from "../ui";

type FilterId = "all" | "pinned" | "favorite" | "urgent" | "expiring" | "checklist";

const EXPIRY_OPTIONS: { id: string; labelKey: TKey; ms: number | null }[] = [
  { id: "never", labelKey: "quicknotes.expiresNever", ms: null },
  { id: "1h", labelKey: "quicknotes.expires1h", ms: 3600_000 },
  { id: "6h", labelKey: "quicknotes.expires6h", ms: 6 * 3600_000 },
  { id: "12h", labelKey: "quicknotes.expires12h", ms: 12 * 3600_000 },
  { id: "24h", labelKey: "quicknotes.expires24h", ms: 24 * 3600_000 },
  { id: "3d", labelKey: "quicknotes.expires3d", ms: 3 * 24 * 3600_000 },
  { id: "7d", labelKey: "quicknotes.expires7d", ms: 7 * 24 * 3600_000 },
];

function hashId(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function paperColor(note: QuickNote): string {
  if ((QUICK_NOTE_COLORS as string[]).includes(note.color)) return note.color;
  return QUICK_NOTE_COLORS[hashId(note.id) % QUICK_NOTE_COLORS.length];
}

function tiltFor(note: QuickNote): number {
  if (note.pinned) return 0;
  return ((hashId(note.id) % 9) - 4) * 0.55;
}

export function StickyNotesBoard() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const notes = useQuickNoteStore((s) => s.items);
  const remove = useQuickNoteStore((s) => s.remove);
  const toast = useUiStore((s) => s.toast);
  const [content, setContent] = useState("");
  const [color, setColor] = useState(QUICK_NOTE_COLORS[0]);
  const [mode, setMode] = useState<"text" | "checklist">("text");
  const [checklist, setChecklist] = useState<QuickNoteCheck[]>([]);
  const [checkInput, setCheckInput] = useState("");
  const [expiryId, setExpiryId] = useState("never");
  const [filter, setFilter] = useState<FilterId>("all");
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    void cleanupExpiredQuickNotes();
    const id = window.setInterval(() => void cleanupExpiredQuickNotes(), 60000);
    return () => window.clearInterval(id);
  }, []);

  const add = async () => {
    const text = content.trim();
    if (mode === "text" && !text) return;
    if (mode === "checklist" && checklist.length === 0) return;
    const expiry = EXPIRY_OPTIONS.find((o) => o.id === expiryId);
    const expiresAt =
      expiry?.ms != null ? new Date(Date.now() + expiry.ms).toISOString() : null;
    await createQuickNote(text, color, {
      checklist: mode === "checklist" ? checklist : undefined,
      expiresAt,
    });
    setContent("");
    setChecklist([]);
    setCheckInput("");
    setMode("text");
    setExpiryId("never");
    toast(t("toast.saved"), "success");
  };

  const addCheckItem = () => {
    const text = checkInput.trim();
    if (!text) return;
    setChecklist([...checklist, { id: newId("chk"), text, done: false }]);
    setCheckInput("");
  };

  const sorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    return notes
      .filter((n) => {
        if (q) {
          const hay = `${n.content} ${(n.checklist ?? []).map((c) => c.text).join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (filter === "pinned") return n.pinned === true;
        if (filter === "favorite") return n.favorite === true;
        if (filter === "urgent") return n.urgent === true;
        if (filter === "checklist") return (n.checklist?.length ?? 0) > 0;
        if (filter === "expiring")
          return !!n.expiresAt && new Date(n.expiresAt).getTime() > now;
        return true;
      })
      .sort((a, b) => {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        if (!!a.urgent !== !!b.urgent) return a.urgent ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [notes, filter, query]);

  const filters: { id: FilterId; label: TKey }[] = [
    { id: "all", label: "quicknotes.all" },
    { id: "pinned", label: "quicknotes.pinned" },
    { id: "favorite", label: "quicknotes.favorite" },
    { id: "urgent", label: "quicknotes.urgent" },
    { id: "expiring", label: "quicknotes.expiring" },
    { id: "checklist", label: "quicknotes.checklist" },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="card relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl"
        />
        <div className="relative p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-amber-400/25 bg-amber-400/10 text-amber-300">
                <StickyNote size={15} />
              </span>
              <div className="segmented">
                <button
                  type="button"
                  onClick={() => setMode("text")}
                  className={`segmented-item ${mode === "text" ? "active active-accent" : ""}`}
                >
                  {t("quicknotes.textMode")}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("checklist")}
                  className={`segmented-item flex items-center gap-1.5 ${mode === "checklist" ? "active active-accent" : ""}`}
                >
                  <CheckSquare size={13} /> {t("quicknotes.checklistMode")}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock size={13} className="text-muted" />
              <select
                value={expiryId}
                onChange={(e) => setExpiryId(e.target.value)}
                className="input w-auto py-1.5 text-xs"
                title={t("quicknotes.expires")}
              >
                {EXPIRY_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {t("quicknotes.expires")}: {t(o.labelKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {mode === "text" ? (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void add();
              }}
              placeholder={t("quicknotes.placeholder")}
              rows={2}
              className="input resize-none"
            />
          ) : (
            <div className="space-y-2">
              {checklist.length > 0 && (
                <div className="space-y-1.5">
                  {checklist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 rounded-[11px] border border-white/[0.07] bg-white/[0.035] px-3 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setChecklist(
                            checklist.map((c) =>
                              c.id === item.id ? { ...c, done: !c.done } : c,
                            ),
                          )
                        }
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          item.done
                            ? "border-transparent bg-accent accent-fg"
                            : "border-white/[0.2]"
                        }`}
                      >
                        {item.done && <Check size={11} />}
                      </button>
                      <span className={`flex-1 text-sm ${item.done ? "text-muted line-through" : ""}`}>
                        {item.text}
                      </span>
                      <IconButton
                        label={t("common.delete")}
                        onClick={() => setChecklist(checklist.filter((c) => c.id !== item.id))}
                        className="h-6 w-6"
                      >
                        <X size={12} />
                      </IconButton>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  value={checkInput}
                  onChange={(e) => setCheckInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCheckItem();
                    }
                  }}
                  placeholder={t("quicknotes.addItem")}
                  className="input"
                />
                <Button variant="outline" icon={<Plus size={14} />} onClick={addCheckItem}>
                  {t("common.add")}
                </Button>
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {QUICK_NOTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  title={c}
                  aria-label={`Color ${c}`}
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-[8px] border border-black/25 shadow-[0_3px_6px_-2px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.45)] transition ${
                    color === c
                      ? "scale-110 ring-2 ring-white/80 ring-offset-2 ring-offset-[rgb(var(--c-surface))]"
                      : "hover:-translate-y-0.5"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <Button
              icon={<StickyNote size={15} />}
              onClick={() => void add()}
              disabled={mode === "text" ? !content.trim() : checklist.length === 0}
            >
              {t("quicknotes.create")}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="segmented flex-wrap">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`segmented-item ${filter === f.id ? "active active-accent" : ""}`}
            >
              {t(f.label)}
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-52 max-w-full">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("common.search")}
            className="input py-1.5 pl-8 text-xs"
          />
        </div>
      </div>

      <div className="card sticky-board relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted/70">
            <StickyNote size={13} className="text-amber-300" />
            {t("notes.tabSticky")}
            <span className="inline-flex items-center rounded-full border border-white/[0.09] bg-white/[0.055] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-muted">
              {sorted.length}
            </span>
          </p>
          <span className="hidden text-[10px] text-muted/50 sm:block">
            {t("quicknotes.subtitle")}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {sorted.length === 0 ? (
            <EmptyState
              icon={<StickyNote size={22} />}
              title={t("quicknotes.empty")}
              hint={t("quicknotes.emptyHint")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {sorted.map((note) => (
                <StickyNoteCard
                  key={note.id}
                  note={note}
                  lang={lang}
                  onDelete={() => setDeleting(note.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title={t("common.deleteConfirmTitle")}
        text={t("common.deleteConfirmText")}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void remove(deleting);
        }}
      />
    </div>
  );
}

function StickyNoteCard({
  note,
  lang,
  onDelete,
}: {
  note: QuickNote;
  lang: "en" | "es" | "fr" | "de" | "pt";
  onDelete: () => void;
}) {
  const t = useT();
  const update = useQuickNoteStore((s) => s.update);
  const [itemText, setItemText] = useState("");
  const checklist = note.checklist ?? [];
  const paper = paperColor(note);
  const expiresAt = note.expiresAt ? new Date(note.expiresAt) : null;
  const expiringSoon =
    expiresAt &&
    expiresAt.getTime() - Date.now() < 24 * 3600_000 &&
    expiresAt.getTime() > Date.now();

  const addItem = () => {
    const text = itemText.trim();
    if (!text) return;
    void update(note.id, {
      checklist: [...checklist, { id: newId("chk"), text, done: false }],
    });
    setItemText("");
  };

  const actionClass =
    "h-7 w-7 text-[#2f2a1f]/55 hover:bg-black/[0.09] hover:text-[#2f2a1f]";

  return (
    <div
      className="group relative"
      style={{ "--sticky-tilt": `${tiltFor(note)}deg` } as CSSProperties}
    >
      <div
        className="sticky-note flex min-h-[190px] flex-col rounded-[3px] p-4 pb-3"
        style={{ backgroundColor: paper }}
      >
        {note.pinned ? <span className="sticky-pin" /> : <span className="sticky-tape" />}

        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#2f2a1f]/70">
            {note.favorite && <Star size={12} className="fill-current text-amber-700" />}
            {note.urgent && <Flame size={12} className="text-red-700" />}
          </div>
          <div className="flex items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
            <IconButton
              label={note.pinned ? t("common.unpin") : t("common.pin")}
              onClick={() => void update(note.id, { pinned: !note.pinned })}
              className={`${actionClass} ${note.pinned ? "!text-amber-800" : ""}`}
            >
              <Pin size={13} className={note.pinned ? "fill-current" : ""} />
            </IconButton>
            <IconButton
              label={t("quicknotes.favorite")}
              onClick={() => void update(note.id, { favorite: !note.favorite })}
              className={`${actionClass} ${note.favorite ? "!text-amber-800" : ""}`}
            >
              <Star size={13} className={note.favorite ? "fill-current" : ""} />
            </IconButton>
            <IconButton
              label={t("quicknotes.urgent")}
              onClick={() => void update(note.id, { urgent: !note.urgent })}
              className={`${actionClass} ${note.urgent ? "!text-red-800" : ""}`}
            >
              <Flame size={13} />
            </IconButton>
            <IconButton label={t("common.delete")} onClick={onDelete} className={actionClass}>
              <Trash2 size={13} />
            </IconButton>
          </div>
        </div>

        {note.content && (
          <textarea
            value={note.content}
            onChange={(e) => void update(note.id, { content: e.target.value })}
            rows={Math.min(7, Math.max(2, note.content.split("\n").length))}
            className="sticky-ink w-full flex-1 resize-none bg-transparent text-[14px] font-medium leading-[1.55] outline-none"
          />
        )}

        {checklist.length > 0 && (
          <div className="mt-1 space-y-1.5">
            {checklist.map((item) => (
              <div key={item.id} className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void update(note.id, {
                      checklist: checklist.map((c) =>
                        c.id === item.id ? { ...c, done: !c.done } : c,
                      ),
                    })
                  }
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                    item.done
                      ? "border-transparent bg-[#2f2a1f] text-[#fff7d6]"
                      : "border-[#2f2a1f]/35"
                  }`}
                >
                  {item.done && <Check size={11} />}
                </button>
                <span
                  className={`flex-1 text-[13px] leading-snug ${
                    item.done
                      ? "text-[#2f2a1f]/45 line-through"
                      : "text-[#2f2a1f]/90"
                  }`}
                >
                  {item.text}
                </span>
                <button
                  type="button"
                  aria-label={t("common.delete")}
                  onClick={() =>
                    void update(note.id, {
                      checklist: checklist.filter((c) => c.id !== item.id),
                    })
                  }
                  className="text-[#2f2a1f]/40 transition hover:text-red-700"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}

        {checklist.length > 0 && (
          <input
            value={itemText}
            onChange={(e) => setItemText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addItem();
            }}
            placeholder={t("quicknotes.addItem")}
            className="sticky-ink mt-2 w-full rounded-[6px] border border-[#2f2a1f]/15 bg-black/[0.04] px-2 py-1.5 text-[12px] outline-none placeholder:text-[#2f2a1f]/40 focus:border-[#2f2a1f]/35"
          />
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-[10px] font-medium text-[#2f2a1f]/55">
          <span>{formatTimeAgo(note.updatedAt, lang)}</span>
          {expiresAt && (
            <span
              className={`flex items-center gap-1 rounded-full px-1.5 py-0.5 ${
                expiringSoon
                  ? "bg-red-600/15 text-red-900"
                  : "bg-black/[0.06] text-[#2f2a1f]/60"
              }`}
            >
              <Clock size={10} /> {formatDateTimePrefs(expiresAt)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
