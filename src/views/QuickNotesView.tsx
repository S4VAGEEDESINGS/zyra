import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import type { QuickNote, QuickNoteCheck } from "../types";
import { useT, type TKey } from "../lib/i18n";
import { formatTimeAgo } from "../lib/date";
import { newId } from "../lib/ids";
import {
  useQuickNoteStore,
  createQuickNote,
  cleanupExpiredQuickNotes,
  QUICK_NOTE_COLORS,
} from "../stores/noteStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { Button, ConfirmDialog, EmptyState, IconButton, PageHeader } from "../components/ui";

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

export function QuickNotesView() {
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
    <div className="animate-fade-in">
      <PageHeader icon={<StickyNote size={20} />} title={t("quicknotes.title")} subtitle={t("quicknotes.subtitle")} />

      <div className="card mb-4 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {QUICK_NOTE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full border border-white/20 transition ${
                  color === c
                    ? "ring-2 ring-[rgb(var(--c-text))] ring-offset-2 ring-offset-[rgb(var(--c-surface))]"
                    : "hover:scale-110"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <Button
            icon={<Plus size={15} />}
            onClick={() => void add()}
            disabled={mode === "text" ? !content.trim() : checklist.length === 0}
          >
            {t("quicknotes.added")}
          </Button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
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
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("common.search")}
          className="input w-48 py-1.5 text-xs"
        />
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<StickyNote size={22} />}
          title={t("quicknotes.empty")}
          hint={t("quicknotes.emptyHint")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {sorted.map((note) => (
            <QuickNoteCard
              key={note.id}
              note={note}
              lang={lang}
              onDelete={() => setDeleting(note.id)}
            />
          ))}
        </div>
      )}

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

function QuickNoteCard({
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
  const expiresAt = note.expiresAt ? new Date(note.expiresAt) : null;
  const expiringSoon =
    expiresAt && expiresAt.getTime() - Date.now() < 24 * 3600_000 && expiresAt.getTime() > Date.now();

  const addItem = () => {
    const text = itemText.trim();
    if (!text) return;
    void update(note.id, {
      checklist: [...checklist, { id: newId("chk"), text, done: false }],
    });
    setItemText("");
  };

  return (
    <div
      className="group relative rounded-[16px] border p-4 transition hover:-translate-y-0.5"
      style={{
        backgroundColor: `${note.color}1a`,
        borderColor: `${note.color}55`,
      }}
    >
      <div className="absolute inset-x-0 top-0 h-1 rounded-t-[16px]" style={{ backgroundColor: note.color }} />
      <div className="mb-2 flex items-center gap-1">
        <div className="flex-1" />
        <IconButton
          label={note.pinned ? t("common.unpin") : t("common.pin")}
          onClick={() => void update(note.id, { pinned: !note.pinned })}
          className={`h-7 w-7 ${note.pinned ? "text-accent" : ""}`}
        >
          <Pin size={13} />
        </IconButton>
        <IconButton
          label={t("quicknotes.favorite")}
          onClick={() => void update(note.id, { favorite: !note.favorite })}
          className={`h-7 w-7 ${note.favorite ? "text-amber-400" : ""}`}
        >
          <Star size={13} className={note.favorite ? "fill-current" : ""} />
        </IconButton>
        <IconButton
          label={t("quicknotes.urgent")}
          onClick={() => void update(note.id, { urgent: !note.urgent })}
          className={`h-7 w-7 ${note.urgent ? "text-red-400" : ""}`}
        >
          <Flame size={13} />
        </IconButton>
        <IconButton label={t("common.delete")} onClick={onDelete} className="h-7 w-7">
          <Trash2 size={13} />
        </IconButton>
      </div>

      {note.content && (
        <textarea
          value={note.content}
          onChange={(e) => void update(note.id, { content: e.target.value })}
          rows={Math.min(6, Math.max(2, note.content.split("\n").length))}
          className="w-full resize-none bg-transparent text-sm leading-relaxed outline-none"
        />
      )}

      {checklist.length > 0 && (
        <div className="mt-1 space-y-1.5">
          {checklist.map((item) => (
            <div key={item.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void update(note.id, {
                    checklist: checklist.map((c) =>
                      c.id === item.id ? { ...c, done: !c.done } : c,
                    ),
                  })
                }
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  item.done ? "border-transparent bg-accent accent-fg" : "border-white/30"
                }`}
              >
                {item.done && <Check size={11} />}
              </button>
              <span
                className={`flex-1 text-[13px] leading-snug ${item.done ? "text-muted line-through" : ""}`}
              >
                {item.text}
              </span>
              <button
                type="button"
                aria-label={t("common.delete")}
                onClick={() =>
                  void update(note.id, { checklist: checklist.filter((c) => c.id !== item.id) })
                }
                className="text-muted/50 opacity-100 transition hover:text-red-400"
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
          className="mt-2 w-full rounded-[9px] border border-white/[0.1] bg-white/[0.05] px-2.5 py-1.5 text-xs outline-none placeholder:text-muted/55 focus:border-accent/50"
        />
      )}

      <div className="mt-2.5 flex items-center justify-between text-[10px] text-muted/80">
        <span>{formatTimeAgo(note.updatedAt, lang)}</span>
        {expiresAt && (
          <span
            className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 ${
              expiringSoon
                ? "border-red-400/30 bg-red-500/[0.12] text-red-400"
                : "border-white/[0.1] bg-white/[0.05]"
            }`}
          >
            <Clock size={10} /> {expiresAt.toLocaleDateString()} {expiresAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
      </div>
    </div>
  );
}
