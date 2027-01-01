import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Search,
  NotebookPen,
  Pin,
  Trash2,
  Bold,
  Italic,
  Underline,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Link2,
  Minus,
  FolderPlus,
  Pencil,
  X,
  FilePlus2,
  Users,
  CalendarRange,
  Lightbulb,
  BookOpen,
  Paperclip,
  Strikethrough,
  Heading3,
  CheckSquare,
  Download,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  FileText,
  Check,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import type { Note, NoteAttachment, NoteGroup } from "../types";
import { useT, type TKey } from "../lib/i18n";
import { formatTimeAgo } from "../lib/date";
import { newId } from "../lib/ids";
import { sanitizeNoteHtml } from "../lib/sanitize";
import { useUiStore } from "../stores/uiStore";
import {
  useNoteStore,
  useNoteGroupStore,
  useQuickNoteStore,
  createNote,
  updateNote,
  createNoteGroup,
} from "../stores/noteStore";
import { useSettingsStore } from "../stores/settingsStore";
import { PROJECT_COLORS } from "../stores/projectStore";
import { Button, ColorPicker, ConfirmDialog, EmptyState, IconButton, Modal } from "../components/ui";
import { StickyNotesBoard } from "../components/notes/StickyNotesBoard";

type GroupFilter = "all" | "ungrouped" | string;

export function NotesView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const notes = useNoteStore((s) => s.items);
  const groups = useNoteGroupStore((s) => s.items);
  const quickNotes = useQuickNoteStore((s) => s.items);

  const [tab, setTab] = useState<"notes" | "sticky">("notes");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>("all");
  const [query, setQuery] = useState("");
  const [templateOpen, setTemplateOpen] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<NoteAttachment | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [zen, setZen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const attachInputRef = useRef<HTMLInputElement>(null);
  const toast = useUiStore((s) => s.toast);

  useEffect(() => {
    if (!zen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zen]);
  const [groupModal, setGroupModal] = useState<{ open: boolean; group: NoteGroup | null }>({
    open: false,
    group: null,
  });
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<NoteGroup | null>(null);

  const selectedNote = notes.find((n) => n.id === selectedId) ?? null;
  const editorRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    if (selectedId && !notes.some((n) => n.id === selectedId)) {
      setSelectedId(null);
    }
  }, [notes, selectedId]);

  useEffect(() => {
    if (editorRef.current && selectedNote) {
      editorRef.current.innerHTML = sanitizeNoteHtml(selectedNote.content || "");
    }
    // Only reset the DOM when switching notes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNote?.id]);

  useEffect(() => {
    return () => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    };
  }, []);

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  const groupCounts = useMemo(() => {
    const byGroup = new Map<string, number>();
    let ungrouped = 0;
    for (const note of notes) {
      if (note.groupId) byGroup.set(note.groupId, (byGroup.get(note.groupId) ?? 0) + 1);
      else ungrouped += 1;
    }
    return { byGroup, ungrouped };
  }, [notes]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const note of notes) for (const tag of note.tags ?? []) set.add(tag);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [notes]);

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (tagFilter && !(note.tags ?? []).includes(tagFilter)) return false;
        if (groupFilter === "ungrouped" && note.groupId !== null) return false;
        if (groupFilter !== "all" && groupFilter !== "ungrouped" && note.groupId !== groupFilter)
          return false;
        if (q) {
          const hay = `${note.title} ${note.content.replace(/<[^>]+>/g, " ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, groupFilter, query, tagFilter]);

  const newNote = async (preset?: { title: string; content: string }) => {
    const groupId =
      groupFilter === "all" || groupFilter === "ungrouped" ? null : groupFilter;
    const note = await createNote({
      groupId,
      title: preset?.title ?? "",
      content: preset?.content ?? "",
    });
    setSelectedId(note.id);
    setTemplateOpen(false);
  };

  const saveContent = () => {
    if (!selectedNote || !editorRef.current) return;
    const html = sanitizeNoteHtml(editorRef.current.innerHTML);
    void updateNote(selectedNote.id, { content: html });
  };

  const handleInput = () => {
    if (!selectedNote) return;
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      saveContent();
    }, 500);
  };

  const exec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    handleInput();
  };

  const insertLink = () => {
    const url = window.prompt(t("notes.linkPrompt"));
    if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) exec("createLink", url.trim());
  };

  const addTag = () => {
    if (!selectedNote) return;
    const value = tagInput.trim().replace(/^#/, "");
    const current = selectedNote.tags ?? [];
    if (!value || current.includes(value)) {
      setTagInput("");
      return;
    }
    void updateNote(selectedNote.id, { tags: [...current, value] });
    setTagInput("");
  };

  const removeTag = (tag: string) => {
    if (!selectedNote) return;
    void updateNote(selectedNote.id, {
      tags: (selectedNote.tags ?? []).filter((x) => x !== tag),
    });
  };

  const htmlToMarkdown = (html: string): string => {
    return html
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, "# $1\n\n")
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "## $1\n\n")
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "### $1\n\n")
      .replace(/<(strong|b)[^>]*>(.*?)<\/\1>/gi, "**$2**")
      .replace(/<(em|i)[^>]*>(.*?)<\/\1>/gi, "*$2*")
      .replace(/<(u)[^>]*>(.*?)<\/\1>/gi, "_$2_")
      .replace(/<(s|strike|del)[^>]*>(.*?)<\/\1>/gi, "~~$2~~")
      .replace(/<li[^>]*>(.*?)<\/li>/gi, "- $1\n")
      .replace(/<\/?(ul|ol)[^>]*>/gi, "\n")
      .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gis, "> $1\n\n")
      .replace(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, "[$2]($1)")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div)>/gi, "\n")
      .replace(/<hr\s*\/?>/gi, "\n---\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  };

  const downloadText = (text: string, filename: string, mime: string) => {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportNote = (format: "md" | "html") => {
    if (!selectedNote) return;
    const safeName = (selectedNote.title || t("notes.untitled")).replace(/[^\w\- ]+/g, "").trim() || "note";
    if (format === "md") {
      downloadText(htmlToMarkdown(selectedNote.content || ""), `${safeName}.md`, "text/markdown");
    } else {
      downloadText(
        `<!doctype html><html><head><meta charset="utf-8"><title>${safeName}</title></head><body>${sanitizeNoteHtml(selectedNote.content || "")}</body></html>`,
        `${safeName}.html`,
        "text/html",
      );
    }
  };

  const wordCount = selectedNote
    ? selectedNote.content
        .replace(/<[^>]+>/g, " ")
        .trim()
        .split(/\s+/)
        .filter(Boolean).length
    : 0;

  const addAttachments = (files: FileList | null) => {
    if (!files || !selectedNote) return;
    const valid: File[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        toast(t("notes.imageOnly"), "error");
        continue;
      }
      if (file.size > 1.5 * 1024 * 1024) {
        toast(t("notes.imageTooBig"), "error");
        continue;
      }
      valid.push(file);
    }
    if (valid.length === 0) return;
    const noteId = selectedNote.id;
    void Promise.all(
      valid.map(
        (file) =>
          new Promise<NoteAttachment>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({
                id: newId("att"),
                name: file.name,
                type: file.type,
                size: file.size,
                dataUrl: String(reader.result),
              });
            reader.onerror = () => reject(new Error("read"));
            reader.readAsDataURL(file);
          }),
      ),
    )
      .then(async (atts) => {
        const current = useNoteStore.getState().items.find((n) => n.id === noteId);
        if (!current) return;
        await updateNote(noteId, {
          attachments: [...(current.attachments ?? []), ...atts],
        });
      })
      .catch(() => toast(t("common.error"), "error"));
  };

  const removeAttachment = (id: string) => {
    if (!selectedNote) return;
    void updateNote(selectedNote.id, {
      attachments: (selectedNote.attachments ?? []).filter((a) => a.id !== id),
    });
  };

  const toolbar: { icon: typeof Bold; label: string; action: () => void }[] = [
    { icon: Bold, label: t("notes.bold"), action: () => exec("bold") },
    { icon: Italic, label: t("notes.italic"), action: () => exec("italic") },
    { icon: Underline, label: t("notes.underline"), action: () => exec("underline") },
    { icon: Heading1, label: t("notes.heading1"), action: () => exec("formatBlock", "h1") },
    { icon: Heading2, label: t("notes.heading2"), action: () => exec("formatBlock", "h2") },
    { icon: List, label: t("notes.bulletList"), action: () => exec("insertUnorderedList") },
    { icon: ListOrdered, label: t("notes.orderedList"), action: () => exec("insertOrderedList") },
    { icon: Quote, label: t("notes.quote"), action: () => exec("formatBlock", "blockquote") },
    { icon: Strikethrough, label: t("notes.strike"), action: () => exec("strikeThrough") },
    { icon: Heading3, label: t("notes.heading3"), action: () => exec("formatBlock", "h3") },
    {
      icon: CheckSquare,
      label: t("notes.checklist"),
      action: () => exec("insertHTML", "<div>☐&nbsp;</div>"),
    },
    { icon: Link2, label: t("notes.link"), action: insertLink },
    { icon: Minus, label: t("notes.horizontalRule"), action: () => exec("insertHorizontalRule") },
    {
      icon: Paperclip,
      label: t("notes.attachImage"),
      action: () => attachInputRef.current?.click(),
    },
  ];

  return (
    <div className="animate-fade-in flex h-full min-h-0 flex-col">
      {!zen && (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-[14px] border border-white/[0.08] bg-white/[0.03] p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
            <button
              type="button"
              onClick={() => setTab("notes")}
              className={`flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-medium transition ${
                tab === "notes"
                  ? "bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)]"
                  : "text-muted hover:bg-white/[0.06] hover:text-content"
              }`}
            >
              <NotebookPen size={14} />
              {t("notes.tabNotes")}
            </button>
            <button
              type="button"
              onClick={() => setTab("sticky")}
              className={`flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-medium transition ${
                tab === "sticky"
                  ? "bg-accent accent-fg shadow-[0_10px_24px_-12px_rgb(var(--c-accent)),inset_0_1px_0_rgb(255_255_255/0.25)]"
                  : "text-muted hover:bg-white/[0.06] hover:text-content"
              }`}
            >
              <StickyNote size={14} />
              {t("notes.tabSticky")}
              {quickNotes.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    tab === "sticky" ? "bg-black/15" : "bg-white/[0.08] text-muted"
                  }`}
                >
                  {quickNotes.length}
                </span>
              )}
            </button>
          </div>
          {tab === "notes" && (
            <Button icon={<Plus size={15} />} onClick={() => setTemplateOpen(true)}>
              {t("notes.newNote")}
            </Button>
          )}
        </div>
      )}

      {!zen && (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border border-accent/25 bg-gradient-to-br from-accent/25 via-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_20px_44px_-20px_rgb(var(--c-accent)/0.85)] sm:flex">
              {tab === "notes" ? <NotebookPen size={28} /> : <StickyNote size={28} />}
            </div>
            <div className="min-w-0">
              <h1 className="text-gradient text-4xl font-semibold leading-none tracking-tight sm:text-[42px]">
                {t("notes.title")}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--c-accent))]" />
                  {t(notes.length === 1 ? "notes.notesCountOne" : "notes.notesCount", {
                    count: notes.length,
                  })}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                  <StickyNote size={11} />
                  {t(
                    quickNotes.length === 1
                      ? "notes.stickyCountOne"
                      : "notes.stickyCount",
                    { count: quickNotes.length },
                  )}
                </span>
              </div>
            </div>
          </div>
          <p className="hidden max-w-xs text-right text-xs leading-relaxed text-muted md:block">
            {t("notes.subtitle")}
          </p>
        </div>
      )}

      {tab === "sticky" ? (
        <StickyNotesBoard />
      ) : (
      <div className="flex min-h-0 flex-1 gap-4">
        <div className={`card w-[188px] shrink-0 flex-col p-2.5 ${zen ? "hidden" : "hidden lg:flex"}`}>
          <p className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/60">
            {t("notes.groups")}
          </p>
          <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
            <button
              type="button"
              onClick={() => setGroupFilter("all")}
              className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[12.5px] font-medium transition ${
                groupFilter === "all"
                  ? "bg-accent/[0.13] text-accent shadow-[inset_0_0_0_1px_rgb(var(--c-accent)/0.22)]"
                  : "text-muted hover:bg-white/[0.05] hover:text-content"
              }`}
            >
              <NotebookPen size={14} className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{t("notes.allNotes")}</span>
              <span className="shrink-0 text-[10px] tabular-nums opacity-60">{notes.length}</span>
            </button>
            {groups.map((group) => (
              <div key={group.id} className="group flex items-center">
                <button
                  type="button"
                  onClick={() => setGroupFilter(group.id)}
                  className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[12.5px] font-medium transition ${
                    groupFilter === group.id
                      ? "bg-accent/[0.13] text-accent shadow-[inset_0_0_0_1px_rgb(var(--c-accent)/0.22)]"
                      : "text-muted hover:bg-white/[0.05] hover:text-content"
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: group.color,
                      boxShadow: `0 0 8px ${group.color}88`,
                    }}
                  />
                  <span className="min-w-0 flex-1 truncate">{group.name}</span>
                  <span className="shrink-0 text-[10px] tabular-nums opacity-60">
                    {groupCounts.byGroup.get(group.id) ?? 0}
                  </span>
                </button>
                <div className="hidden shrink-0 items-center group-hover:flex">
                  <IconButton
                    label={t("notes.editGroup")}
                    onClick={() => setGroupModal({ open: true, group })}
                    className="h-6 w-6"
                  >
                    <Pencil size={11} />
                  </IconButton>
                  <IconButton
                    label={t("common.delete")}
                    onClick={() => setDeletingGroup(group)}
                    className="h-6 w-6"
                  >
                    <Trash2 size={11} />
                  </IconButton>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setGroupFilter("ungrouped")}
              className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[12.5px] font-medium transition ${
                groupFilter === "ungrouped"
                  ? "bg-accent/[0.13] text-accent shadow-[inset_0_0_0_1px_rgb(var(--c-accent)/0.22)]"
                  : "text-muted hover:bg-white/[0.05] hover:text-content"
              }`}
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-muted/40" />
              <span className="min-w-0 flex-1 truncate">{t("notes.ungrouped")}</span>
              <span className="shrink-0 text-[10px] tabular-nums opacity-60">
                {groupCounts.ungrouped}
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setGroupModal({ open: true, group: null })}
            className="mt-2 flex items-center justify-center gap-2 rounded-[10px] border border-dashed border-white/[0.09] px-2.5 py-2 text-xs font-medium text-muted transition hover:border-accent/45 hover:bg-accent/[0.05] hover:text-content"
          >
            <FolderPlus size={14} /> {t("notes.newGroup")}
          </button>
        </div>

        <div className={`card w-[264px] shrink-0 flex-col overflow-hidden ${zen ? "hidden" : "flex"}`}>
          <div className="border-b border-white/[0.07] p-3">
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("notes.searchNotes")}
                className="input py-2 pl-8 pr-8 text-xs"
              />
              {query && (
                <button
                  type="button"
                  aria-label={t("common.clear")}
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-content"
                >
                  <X size={12} />
                </button>
              )}
            </div>
            {allTags.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setTagFilter(null)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] transition ${
                    tagFilter === null
                      ? "border-accent/50 bg-accent/15 text-accent"
                      : "border-white/[0.1] bg-white/[0.04] text-muted hover:text-content"
                  }`}
                >
                  {t("notes.allTags")}
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] transition ${
                      tagFilter === tag
                        ? "border-accent/50 bg-accent/15 text-accent"
                        : "border-white/[0.1] bg-white/[0.04] text-muted hover:text-content"
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center justify-between px-4 pb-1 pt-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/60">
              {t("notes.allNotes")}
            </span>
            <span className="text-[10px] font-semibold tabular-nums text-muted/60">
              {visibleNotes.length}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {visibleNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[13px] border border-white/[0.08] bg-white/[0.04] text-muted">
                  <NotebookPen size={17} />
                </div>
                <p className="text-xs text-muted">{t("notes.noNotes")}</p>
              </div>
            ) : (
              visibleNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setSelectedId(note.id)}
                  className={`group relative mb-1.5 block w-full overflow-hidden rounded-[13px] border p-3 text-left transition-all ${
                    note.id === selectedId
                      ? "border-accent/40 bg-gradient-to-br from-accent/[0.16] to-accent/[0.03] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                      : "border-white/[0.045] bg-white/[0.02] hover:border-white/[0.1] hover:bg-white/[0.05]"
                  }`}
                >
                  {note.id === selectedId && (
                    <span className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-accent shadow-[0_0_10px_rgb(var(--c-accent))]" />
                  )}
                  <span className="flex items-center gap-1.5">
                    {note.pinned && <Pin size={11} className="shrink-0 text-accent" />}
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight">
                      {note.title || t("notes.untitled")}
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-2 block text-[11px] leading-relaxed text-muted">
                    {note.content
                      .replace(/<\/(p|h[1-6]|li|blockquote|div)>/gi, " ")
                      .replace(/<[^>]+>/g, " ")
                      .replace(/\s+/g, " ")
                      .trim()
                      .slice(0, 110) || "—"}
                  </span>
                  <span className="mt-2 flex items-center gap-2 text-[10px] text-muted/70">
                    {note.groupId && groupMap.get(note.groupId) && (
                      <span
                        className="max-w-[110px] truncate rounded-full px-1.5 py-0.5 font-medium"
                        style={{
                          backgroundColor: `${groupMap.get(note.groupId)!.color}20`,
                          color: groupMap.get(note.groupId)!.color,
                        }}
                      >
                        {groupMap.get(note.groupId)!.name}
                      </span>
                    )}
                    <span className="ml-auto shrink-0">{formatTimeAgo(note.updatedAt, lang)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="card flex min-w-0 flex-1 flex-col overflow-hidden">
          {!selectedNote ? (
            <div className="relative flex flex-1 items-center justify-center overflow-hidden">
              <div
                aria-hidden
                className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/10 blur-3xl"
              />
              <EmptyState
                icon={<NotebookPen size={22} />}
                title={t("notes.selectPrompt")}
                hint={t("notes.noNotesHint")}
                action={
                  <Button icon={<Plus size={15} />} onClick={() => setTemplateOpen(true)}>
                    {t("notes.newNote")}
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 border-b border-white/[0.07] px-5 py-3">
                <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-accent/[0.12] text-accent sm:flex">
                  <FileText size={15} />
                </span>
                <input
                  value={selectedNote.title}
                  onChange={(e) => void updateNote(selectedNote.id, { title: e.target.value })}
                  placeholder={t("notes.noteTitlePlaceholder")}
                  className="min-w-0 flex-1 bg-transparent text-lg font-semibold tracking-tight outline-none placeholder:text-muted/45"
                />
                <div className="flex shrink-0 items-center gap-0.5">
                  <IconButton
                    label={selectedNote.pinned ? t("common.unpin") : t("common.pin")}
                    onClick={() => void updateNote(selectedNote.id, { pinned: !selectedNote.pinned })}
                    className={selectedNote.pinned ? "text-accent" : ""}
                  >
                    <Pin size={15} />
                  </IconButton>
                  <IconButton
                    label={zen ? t("notes.exitZen") : t("notes.zen")}
                    onClick={() => setZen(!zen)}
                    className={zen ? "text-accent" : ""}
                  >
                    {zen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                  </IconButton>
                  <IconButton label={t("common.delete")} onClick={() => setDeleting(selectedNote)}>
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.07] px-5 py-2">
                <select
                  value={selectedNote.groupId ?? ""}
                  onChange={(e) =>
                    void updateNote(selectedNote.id, { groupId: e.target.value || null })
                  }
                  className="input w-auto !rounded-[9px] !py-1 text-[11px]"
                >
                  <option value="">{t("notes.ungrouped")}</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                <span className="h-4 w-px bg-white/[0.08]" />
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted/60">
                  #{t("notes.tags")}
                </span>
                {(selectedNote.tags ?? []).map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[10px]"
                  >
                    #{tag}
                    <button
                      type="button"
                      aria-label={t("common.delete")}
                      onClick={() => removeTag(tag)}
                      className="text-muted transition hover:text-red-400"
                    >
                      <X size={10} />
                    </button>
                  </span>
                ))}
                <input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  onBlur={addTag}
                  placeholder={t("notes.tagsPlaceholder")}
                  className="min-w-[120px] flex-1 bg-transparent px-1 py-0.5 text-[11px] outline-none placeholder:text-muted/45"
                />
                <div className="ml-auto flex shrink-0 items-center gap-0.5">
                  <IconButton label={t("notes.exportMd")} onClick={() => exportNote("md")}>
                    <FileText size={15} />
                  </IconButton>
                  <IconButton label={t("notes.exportHtml")} onClick={() => exportNote("html")}>
                    <Download size={15} />
                  </IconButton>
                </div>
              </div>

              <div className="border-b border-white/[0.07] bg-black/[0.08] px-4 py-1.5">
                <div className="flex flex-wrap items-center gap-0.5">
                  {toolbar.map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <span key={idx} className="flex items-center">
                        {(idx === 3 || idx === 9 || idx === 13) && (
                          <span className="mx-1 h-4 w-px bg-white/[0.09]" />
                        )}
                        <IconButton
                          label={item.label}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={item.action}
                        >
                          <Icon size={15} />
                        </IconButton>
                      </span>
                    );
                  })}
                </div>
              </div>

              <input
                ref={attachInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  addAttachments(e.target.files);
                  e.target.value = "";
                }}
              />

              <div className="relative min-h-0 flex-1 overflow-y-auto">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-accent/[0.045] to-transparent"
                />
                <div className="relative mx-auto w-full max-w-3xl px-5 py-6 sm:px-9 sm:py-8">
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    data-placeholder={t("notes.placeholder")}
                    onInput={handleInput}
                    onBlur={saveContent}
                    onPaste={(e) => {
                      e.preventDefault();
                      const text = e.clipboardData.getData("text/plain");
                      if (text) document.execCommand("insertText", false, text);
                    }}
                    className="rte min-h-[280px] text-[15px] leading-[1.85] outline-none"
                    style={{ fontSize: `${zoom}%` }}
                  />
                  {(selectedNote.attachments?.length ?? 0) > 0 && (
                    <div className="mt-8 border-t border-white/[0.07] pt-5">
                      <p className="label mb-3 flex items-center gap-1.5">
                        <Paperclip size={12} /> {t("notes.attachments")} ·{" "}
                        {selectedNote.attachments?.length ?? 0}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        {(selectedNote.attachments ?? []).map((att) => (
                          <div
                            key={att.id}
                            className="group relative h-28 w-28 overflow-hidden rounded-[14px] border border-white/[0.1] bg-white/[0.04] shadow-[0_10px_24px_-14px_rgb(0_0_0/0.7)]"
                          >
                            <button
                              type="button"
                              onClick={() => setPreviewAttachment(att)}
                              className="h-full w-full"
                              title={att.name}
                            >
                              <img
                                src={att.dataUrl}
                                alt={att.name}
                                className="h-full w-full object-cover transition group-hover:scale-105"
                              />
                            </button>
                            <button
                              type="button"
                              aria-label={t("common.delete")}
                              onClick={() => removeAttachment(att.id)}
                              className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition hover:bg-red-500 group-hover:opacity-100"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-black/[0.05] px-5 py-2 text-[11px] text-muted/80">
                <span className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                    <Check size={10} /> {t("notes.autosave")}
                  </span>
                  <span>
                    {wordCount} {t("notes.words")}
                  </span>
                  <span className="text-muted/40">·</span>
                  <span>{selectedNote.updatedAt ? formatTimeAgo(selectedNote.updatedAt, lang) : ""}</span>
                </span>
                <div className="flex items-center gap-1">
                  <IconButton
                    label={t("notes.zoomOut")}
                    onClick={() => setZoom((z) => Math.max(80, z - 10))}
                    className="h-6 w-6"
                  >
                    <ZoomOut size={12} />
                  </IconButton>
                  <span className="w-9 text-center tabular-nums">{zoom}%</span>
                  <IconButton
                    label={t("notes.zoomIn")}
                    onClick={() => setZoom((z) => Math.min(200, z + 10))}
                    className="h-6 w-6"
                  >
                    <ZoomIn size={12} />
                  </IconButton>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      )}

      <Modal
        open={previewAttachment !== null}
        onClose={() => setPreviewAttachment(null)}
        title={previewAttachment?.name ?? ""}
        widthClass="max-w-3xl"
      >
        {previewAttachment && (
          <img
            src={previewAttachment.dataUrl}
            alt={previewAttachment.name}
            className="mx-auto max-h-[70vh] rounded-[14px] object-contain"
          />
        )}
      </Modal>

      <GroupModal
        open={groupModal.open}
        group={groupModal.group}
        onClose={() => setGroupModal({ open: false, group: null })}
      />
      <TemplateModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onPick={(preset) => void newNote(preset)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t("common.deleteConfirmTitle")}
        text={deleting?.title || t("notes.untitled")}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void useNoteStore.getState().remove(deleting.id);
        }}
      />
      <ConfirmDialog
        open={deletingGroup !== null}
        title={t("common.deleteConfirmTitle")}
        text={deletingGroup?.name ?? ""}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeletingGroup(null)}
        onConfirm={() => {
          if (!deletingGroup) return;
          const groupId = deletingGroup.id;
          const affected = notes.filter((n) => n.groupId === groupId);
          void (async () => {
            for (const note of affected) await updateNote(note.id, { groupId: null });
            await useNoteGroupStore.getState().remove(groupId);
            if (groupFilter === groupId) setGroupFilter("all");
          })();
        }}
      />
    </div>
  );
}

function TemplateModal({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (preset: { title: string; content: string }) => void;
}) {
  const t = useT();
  const templates: {
    id: string;
    icon: LucideIcon;
    title: TKey;
    hint: TKey;
    color: string;
    body?: TKey;
  }[] = [
    { id: "blank", icon: FilePlus2, title: "notes.templateBlank", hint: "notes.templateBlankHint", color: "#94a3b8" },
    { id: "meeting", icon: Users, title: "notes.templateMeeting", hint: "notes.templateMeetingHint", color: "#38bdf8", body: "notes.tplMeetingBody" },
    { id: "weekly", icon: CalendarRange, title: "notes.templateWeekly", hint: "notes.templateWeeklyHint", color: "#a78bfa", body: "notes.tplWeeklyBody" },
    { id: "brainstorm", icon: Lightbulb, title: "notes.templateBrainstorm", hint: "notes.templateBrainstormHint", color: "#fbbf24", body: "notes.tplBrainstormBody" },
    { id: "journal", icon: BookOpen, title: "notes.templateJournal", hint: "notes.templateJournalHint", color: "#34d399", body: "notes.tplJournalBody" },
  ];
  return (
    <Modal open={open} onClose={onClose} title={t("notes.chooseTemplate")} widthClass="max-w-lg">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {templates.map((tpl) => {
          const Icon = tpl.icon;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() =>
                onPick({
                  title: tpl.body ? t(tpl.title) : "",
                  content: tpl.body ? t(tpl.body) : "",
                })
              }
              className="group flex items-start gap-3 rounded-[14px] border border-white/[0.08] bg-white/[0.035] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-accent/40 hover:bg-white/[0.065]"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                style={{ backgroundColor: `${tpl.color}22`, color: tpl.color }}
              >
                <Icon size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{t(tpl.title)}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                  {t(tpl.hint)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

function GroupModal({
  open,
  group,
  onClose,
}: {
  open: boolean;
  group: NoteGroup | null;
  onClose: () => void;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS[0]);

  useEffect(() => {
    if (!open) return;
    if (group) {
      setName(group.name);
      setColor(group.color);
    } else {
      setName("");
      setColor(PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)]);
    }
  }, [open, group]);

  const save = async () => {
    if (!name.trim()) return;
    if (group) {
      await useNoteGroupStore.getState().update(group.id, { name: name.trim(), color });
    } else {
      await createNoteGroup(name.trim(), color);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={group ? t("notes.editGroup") : t("notes.newGroup")}
      widthClass="max-w-sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            <X size={14} /> {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={!name.trim()}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">{t("notes.groupName")}</label>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
            }}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("common.color")}</label>
          <ColorPicker value={color} colors={PROJECT_COLORS} onChange={setColor} />
        </div>
      </div>
    </Modal>
  );
}
