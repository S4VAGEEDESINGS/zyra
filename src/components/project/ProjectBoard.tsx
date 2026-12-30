import { useEffect, useState } from "react";
import type { DragEvent as ReactDragEvent } from "react";
import {
  Plus,
  StickyNote,
  CheckSquare,
  Pencil,
  Trash2,
  Check,
  Circle,
  GripVertical,
  MessageSquare,
  Send,
  Maximize2,
} from "lucide-react";
import type {
  CardComment,
  Note,
  ProjectCard,
  ProjectCardKind,
  ProjectColumn,
} from "../../types";
import { useT, type TKey } from "../../lib/i18n";
import { formatTimeAgo, nowISO } from "../../lib/date";
import { newId } from "../../lib/ids";
import { CARD_COLORS, CARD_COLUMNS } from "../../stores/projectCardStore";
import { useAuthStore } from "../../stores/authStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { Button, ColorPicker, IconButton, Modal } from "../ui";

export interface CardDraft {
  kind: ProjectCardKind;
  title: string;
  content: string;
  color: string;
  comments?: CardComment[];
}

interface ColumnDef {
  id: ProjectColumn;
  label: TKey;
  color: string;
}

const COLUMNS: ColumnDef[] = [
  { id: "ideas", label: "projects.boardIdeas", color: "#fbbf24" },
  { id: "todo", label: "projects.boardTodo", color: "#38bdf8" },
  { id: "doing", label: "projects.boardDoing", color: "#a78bfa" },
  { id: "done", label: "projects.boardDone", color: "#34d399" },
];

export function ProjectBoard({
  cards,
  readOnly,
  notes,
  onMoveCard,
  onAddCard,
  onAddFromNote,
  onUpdateCard,
  onDeleteCard,
}: {
  cards: ProjectCard[];
  readOnly: boolean;
  notes: Note[];
  onMoveCard: (id: string, column: ProjectColumn, beforeCardId: string | null) => void;
  onAddCard: (column: ProjectColumn, draft: CardDraft) => void;
  onAddFromNote: (column: ProjectColumn, note: Note) => void;
  onUpdateCard: (id: string, patch: Partial<ProjectCard>) => void;
  onDeleteCard: (id: string) => void;
}) {
  const t = useT();
  const [dragOverColumn, setDragOverColumn] = useState<ProjectColumn | null>(null);
  const [dragOverCard, setDragOverCard] = useState<string | null>(null);
  const [draggingCard, setDraggingCard] = useState<string | null>(null);
  const [modal, setModal] = useState<{
    open: boolean;
    card: ProjectCard | null;
    column: ProjectColumn;
  }>({ open: false, card: null, column: "ideas" });
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewingCard = viewingId
    ? (cards.find((c) => c.id === viewingId) ?? null)
    : null;

  const sortedFor = (column: ProjectColumn) =>
    cards.filter((c) => c.column === column).sort((a, b) => a.order - b.order);

  const readTransfer = (e: ReactDragEvent): { cardId: string | null; noteId: string | null } => {
    let cardId = e.dataTransfer.getData("application/x-zyra-card") || null;
    let noteId = e.dataTransfer.getData("application/x-zyra-note") || null;
    if (!cardId && !noteId) {
      const plain = e.dataTransfer.getData("text/plain") || "";
      if (plain.startsWith("zyra-card:")) cardId = plain.slice("zyra-card:".length);
      else if (plain.startsWith("zyra-note:")) noteId = plain.slice("zyra-note:".length);
    }
    return { cardId, noteId };
  };

  const handleDropOnColumn = (e: ReactDragEvent, column: ProjectColumn) => {
    e.preventDefault();
    setDragOverColumn(null);
    setDragOverCard(null);
    setDraggingCard(null);
    if (readOnly) return;
    const { cardId, noteId } = readTransfer(e);
    if (cardId) {
      onMoveCard(cardId, column, null);
      return;
    }
    if (noteId) {
      const note = notes.find((n) => n.id === noteId);
      if (note) onAddFromNote(column, note);
    }
  };

  const handleDropOnCard = (e: ReactDragEvent, column: ProjectColumn, targetId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverColumn(null);
    setDragOverCard(null);
    setDraggingCard(null);
    if (readOnly) return;
    const { cardId, noteId } = readTransfer(e);
    if (cardId && cardId !== targetId) {
      onMoveCard(cardId, column, targetId);
      return;
    }
    if (noteId) {
      const note = notes.find((n) => n.id === noteId);
      if (note) onAddFromNote(column, note);
    }
  };

  return (
    <>
      <div className="grid min-h-0 flex-1 grid-cols-4 gap-3 overflow-x-auto pb-1">
        {COLUMNS.map((col) => {
          const colCards = sortedFor(col.id);
          const isOver = dragOverColumn === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                if (readOnly) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverColumn(col.id);
              }}
              onDragLeave={(e) => {
                if (e.currentTarget === e.target) setDragOverColumn(null);
              }}
              onDrop={(e) => handleDropOnColumn(e, col.id)}
              className={`glass flex min-h-[320px] min-w-[168px] flex-col transition ${
                isOver && !readOnly
                  ? "border-accent/55 bg-accent/[0.07] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.25),0_22px_52px_-24px_rgb(0_0_0/0.72)]"
                  : ""
              }`}
            >
              <div className="flex items-center gap-2 px-3 py-2.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: col.color, boxShadow: `0 0 10px ${col.color}88` }}
                />
                <span className="flex-1 truncate text-xs font-semibold uppercase tracking-wider text-muted">
                  {t(col.label)}
                </span>
                <span className="rounded-full border border-white/[0.07] bg-white/[0.055] px-1.5 py-0.5 text-[10px] text-muted">
                  {colCards.length}
                </span>
                {!readOnly && (
                  <IconButton
                    label={t("projects.addCard")}
                    onClick={() => setModal({ open: true, card: null, column: col.id })}
                    className="h-6 w-6"
                  >
                    <Plus size={14} />
                  </IconButton>
                )}
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                {colCards.length === 0 ? (
                  <div
                    className={`flex h-24 items-center justify-center rounded-xl border border-dashed px-2 text-center text-[11px] transition ${
                      isOver && !readOnly
                        ? "border-accent/60 text-accent"
                        : "border-white/[0.1] text-muted/60"
                    }`}
                  >
                    {t("projects.emptyColumn")}
                  </div>
                ) : (
                  colCards.map((card) => (
                    <BoardCard
                      key={card.id}
                      card={card}
                      readOnly={readOnly}
                      dragging={draggingCard === card.id}
                      dropTarget={dragOverCard === card.id}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/x-zyra-card", card.id);
                        e.dataTransfer.setData("text/plain", `zyra-card:${card.id}`);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.dropEffect = "move";
                        setDraggingCard(card.id);
                      }}
                      onDragEnd={() => {
                        setDraggingCard(null);
                        setDragOverColumn(null);
                        setDragOverCard(null);
                      }}
                      onDragOverCard={(e) => {
                        if (readOnly || draggingCard === card.id) return;
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = "move";
                        setDragOverCard(card.id);
                      }}
                      onDropCard={(e) => handleDropOnCard(e, col.id, card.id)}
                      onView={() => setViewingId(card.id)}
                      onEdit={() => setModal({ open: true, card, column: col.id })}
                      onDelete={() => onDeleteCard(card.id)}
                      onToggleDone={() =>
                        onUpdateCard(card.id, {
                          done: !card.done,
                          column: !card.done ? "done" : card.column === "done" ? "todo" : card.column,
                        })
                      }
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <CardModal
        open={modal.open}
        card={modal.card}
        defaultColumn={modal.column}
        onClose={() => setModal({ open: false, card: null, column: modal.column })}
        onSave={(draft) => {
          if (modal.card) {
            onUpdateCard(modal.card.id, draft);
          } else {
            onAddCard(modal.column, draft);
          }
          setModal({ open: false, card: null, column: modal.column });
        }}
      />
      <CardViewerModal card={viewingCard} onClose={() => setViewingId(null)} />
    </>
  );
}

function BoardCard({
  card,
  readOnly,
  dragging,
  dropTarget,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDropCard,
  onView,
  onEdit,
  onDelete,
  onToggleDone,
}: {
  card: ProjectCard;
  readOnly: boolean;
  dragging: boolean;
  dropTarget: boolean;
  onDragStart: (e: ReactDragEvent) => void;
  onDragEnd: () => void;
  onDragOverCard: (e: ReactDragEvent) => void;
  onDropCard: (e: ReactDragEvent) => void;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleDone: () => void;
}) {
  const t = useT();
  const KindIcon = card.kind === "task" ? CheckSquare : StickyNote;
  const isNote = card.kind === "note";
  return (
    <div
      draggable={!readOnly}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOverCard}
      onDrop={onDropCard}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        if (isNote) onView();
      }}
      onKeyDown={(e) => {
        if (!isNote) return;
        if (e.key === "Enter" || e.key === " ") {
          if ((e.target as HTMLElement).closest("button")) return;
          e.preventDefault();
          onView();
        }
      }}
      onDoubleClick={() => {
        if (!readOnly && !isNote) onEdit();
      }}
      role={isNote ? "button" : undefined}
      tabIndex={isNote ? 0 : undefined}
      title={isNote ? t("projects.viewNote") : undefined}
      className={`group relative rounded-xl border p-3 transition ${
        isNote
          ? "cursor-pointer active:cursor-pointer"
          : readOnly
            ? ""
            : "cursor-grab active:cursor-grabbing"
      } ${dragging ? "opacity-40" : ""} ${
        dropTarget ? "ring-2 ring-accent/60" : ""
      } ${card.done ? "opacity-70" : ""}`}
      style={{
        backgroundColor: `${card.color}14`,
        borderColor: `${card.color}3d`,
      }}
    >
      <span
        className="absolute inset-x-0 top-0 h-[3px] rounded-t-xl"
        style={{ backgroundColor: card.color }}
      />
      <div className="mb-1.5 flex items-center gap-1.5">
        {!readOnly && (
          <GripVertical
            size={12}
            className="shrink-0 text-muted/50 transition group-hover:text-muted"
          />
        )}
        <KindIcon size={12} className="shrink-0" style={{ color: card.color }} />
        <span className="flex-1 truncate text-[10px] font-semibold uppercase tracking-wider text-muted/80">
          {t(card.kind === "task" ? "projects.kindTask" : "projects.kindNote")}
        </span>
        <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          {isNote && (
            <button
              type="button"
              title={t("projects.viewNote")}
              onClick={(e) => {
                e.stopPropagation();
                onView();
              }}
              className="rounded p-1 text-muted transition hover:bg-black/20 hover:text-content"
            >
              <Maximize2 size={11} />
            </button>
          )}
          {!readOnly && (
            <>
              <button
                type="button"
                title={t("common.edit")}
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                className="rounded p-1 text-muted transition hover:bg-black/20 hover:text-content"
              >
                <Pencil size={11} />
              </button>
              <button
                type="button"
                title={t("common.delete")}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="rounded p-1 text-muted transition hover:bg-black/20 hover:text-red-400"
              >
                <Trash2 size={11} />
              </button>
            </>
          )}
        </div>
      </div>
      {card.title && (
        <p className={`text-sm font-medium leading-snug ${card.done ? "line-through" : ""}`}>
          {card.title}
        </p>
      )}
      {card.content && (
        <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted line-clamp-6">
          {card.content}
        </p>
      )}
      <div className="mt-2 flex items-center justify-between">
        <button
          type="button"
          disabled={readOnly}
          onClick={onToggleDone}
          title={card.done ? t("projects.cardReopen") : t("projects.cardDone")}
          className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
            card.done
              ? "bg-emerald-500/15 text-emerald-400"
              : "text-muted hover:bg-black/20 hover:text-content"
          } ${readOnly ? "pointer-events-none" : ""}`}
        >
          {card.done ? <Check size={11} /> : <Circle size={11} />}
          {t("projects.cardDone")}
        </button>
        {(card.comments?.length ?? 0) > 0 && (
          <span
            className="flex items-center gap-1 text-[10px] font-medium text-muted/80"
            title={t("projects.comments")}
          >
            <MessageSquare size={11} /> {card.comments?.length}
          </span>
        )}
      </div>
    </div>
  );
}

function CardModal({
  open,
  card,
  defaultColumn,
  onClose,
  onSave,
}: {
  open: boolean;
  card: ProjectCard | null;
  defaultColumn: ProjectColumn;
  onClose: () => void;
  onSave: (draft: CardDraft) => void;
}) {
  const t = useT();
  const session = useAuthStore((s) => s.session);
  const settings = useSettingsStore((s) => s.settings);
  const [kind, setKind] = useState<ProjectCardKind>("note");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [color, setColor] = useState(CARD_COLORS[0]);
  const [comments, setComments] = useState<CardComment[]>([]);
  const [commentText, setCommentText] = useState("");

  const author = session?.username || settings.username || "Player";

  useEffect(() => {
    if (!open) return;
    if (card) {
      setKind(card.kind);
      setTitle(card.title);
      setContent(card.content);
      setColor(card.color);
      setComments(card.comments ?? []);
    } else {
      setKind("note");
      setTitle("");
      setContent("");
      const idx = CARD_COLUMNS.indexOf(defaultColumn);
      setColor(CARD_COLORS[(idx + 1) % CARD_COLORS.length]);
      setComments([]);
    }
    setCommentText("");
  }, [open, card, defaultColumn]);

  const canSave = title.trim().length > 0 || content.trim().length > 0;

  const addComment = () => {
    const text = commentText.trim();
    if (!text) return;
    setComments([
      ...comments,
      { id: newId("comment"), author, text, createdAt: nowISO() },
    ]);
    setCommentText("");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={card ? t("projects.editCard") : t("projects.addCard")}
      widthClass="max-w-md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={() =>
              onSave({
                kind,
                title: title.trim(),
                content: content.trim(),
                color,
                comments,
              })
            }
            disabled={!canSave}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.045] px-3 py-2.5">
          <span className="flex items-center gap-2 text-sm">
            {kind === "task" ? <CheckSquare size={15} /> : <StickyNote size={15} />}
            {t("projects.cardKind")}
          </span>
          <div className="segmented">
            {(["note", "task"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`segmented-item ${kind === k ? "active active-accent" : ""}`}
              >
                {t(k === "note" ? "projects.kindNote" : "projects.kindTask")}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">{t("projects.cardTitle")}</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("projects.cardTitlePlaceholder")}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("projects.cardContent")}</label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t("projects.cardContentPlaceholder")}
            rows={5}
            className="input resize-none"
          />
        </div>
        <div>
          <label className="label">{t("common.color")}</label>
          <ColorPicker value={color} colors={CARD_COLORS} onChange={setColor} />
        </div>

        <div className="border-t border-white/[0.08] pt-4">
          <p className="label flex items-center gap-1.5">
            <MessageSquare size={12} /> {t("projects.comments")} · {comments.length}
          </p>
          <div className="space-y-1.5">
            {comments.length === 0 ? (
              <p className="py-1 text-xs text-muted/70">{t("projects.noComments")}</p>
            ) : (
              comments.map((comment) => (
                <div
                  key={comment.id}
                  className="flex items-start gap-2.5 rounded-[12px] border border-white/[0.06] bg-white/[0.035] px-3 py-2"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[10px] font-semibold text-accent">
                    {comment.author.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[11px] font-medium">
                      <span className="truncate">{comment.author}</span>
                      <span className="shrink-0 font-normal text-muted/60">
                        {formatTimeAgo(comment.createdAt, settings.language)}
                      </span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">
                      {comment.text}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addComment();
                }
              }}
              placeholder={t("projects.addComment")}
              className="input py-1.5 text-xs"
            />
            <Button
              variant="outline"
              className="!px-2.5 !py-1.5"
              onClick={addComment}
              disabled={!commentText.trim()}
              icon={<Send size={13} />}
              aria-label={t("projects.commentBtn")}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}


function CardViewerModal({
  card,
  onClose,
}: {
  card: ProjectCard | null;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  if (!card) return null;
  const col = COLUMNS.find((c) => c.id === card.column);
  const comments = card.comments ?? [];
  return (
    <Modal
      open
      onClose={onClose}
      title={t("projects.viewNote")}
      widthClass="max-w-3xl"
      footer={
        <Button onClick={onClose}>{t("common.close")}</Button>
      }
    >
      <div className="space-y-5">
        <div
          className="relative overflow-hidden rounded-[20px] border p-6 sm:p-7"
          style={{
            backgroundColor: `${card.color}0f`,
            borderColor: `${card.color}33`,
          }}
        >
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-1"
            style={{ backgroundColor: card.color }}
          />
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 font-medium text-muted">
              <StickyNote size={12} style={{ color: card.color }} />
              {t("projects.kindNote")}
            </span>
            {col && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 font-medium text-muted">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: col.color }}
                />
                {t(col.label)}
              </span>
            )}
            {card.done && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 font-medium text-emerald-300">
                <Check size={11} /> {t("projects.cardDone")}
              </span>
            )}
            <span className="ml-auto text-[11px] text-muted/70">
              {formatTimeAgo(card.updatedAt, lang)}
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-semibold leading-tight tracking-tight sm:text-[28px]">
            {card.title || t("notes.untitled")}
          </h2>
          <div className="mt-4 min-h-[220px]">
            {card.content ? (
              <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.85] text-content/90">
                {card.content}
              </p>
            ) : (
              <div className="flex min-h-[200px] items-center justify-center rounded-[14px] border border-dashed border-white/[0.09] text-xs text-muted">
                {t("projects.noteEmpty")}
              </div>
            )}
          </div>
        </div>

        {comments.length > 0 && (
          <div>
            <p className="label mb-2.5 flex items-center gap-1.5">
              <MessageSquare size={12} /> {t("projects.comments")} · {comments.length}
            </p>
            <div className="space-y-1.5">
              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="flex items-start gap-2.5 rounded-[12px] border border-white/[0.06] bg-white/[0.035] px-3 py-2"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[10px] font-semibold text-accent">
                    {comment.author.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[11px] font-medium">
                      <span className="truncate">{comment.author}</span>
                      <span className="shrink-0 font-normal text-muted/60">
                        {formatTimeAgo(comment.createdAt, lang)}
                      </span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">
                      {comment.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
