import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  Download,
  FileText,
  MessageSquare,
  Paperclip,
  Send,
  StickyNote,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { ProjectChatNote } from "../../types";
import { useT, type TKey } from "../../lib/i18n";
import { formatTimeAgo, intlLocale } from "../../lib/date";
import { newId } from "../../lib/ids";
import { saveFileDataUrl } from "../../lib/download";
import {
  MAX_CHAT_FILE_BYTES,
  MAX_CHAT_FILES_PER_NOTE,
  formatChatBytes,
} from "../../lib/projectChat";
import { useCollabStore } from "../../stores/collabStore";
import { useAuthStore } from "../../stores/authStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useUiStore } from "../../stores/uiStore";
import { Button, Modal } from "../ui";

export const STICKY_PALETTE = [
  { bg: "#fef08a", ink: "#713f12" },
  { bg: "#fbcfe8", ink: "#831843" },
  { bg: "#bae6fd", ink: "#0c4a6e" },
  { bg: "#bbf7d0", ink: "#14532d" },
  { bg: "#e9d5ff", ink: "#581c87" },
  { bg: "#fed7aa", ink: "#7c2d12" },
] as const;

export function stickyInk(bg: string): string {
  return STICKY_PALETTE.find((c) => c.bg.toLowerCase() === bg.toLowerCase())?.ink ?? "#713f12";
}

function noteRotation(id: string): number {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum = (sum + id.charCodeAt(i)) % 97;
  return ((sum % 5) - 2) * 0.8;
}

const EXPIRY_OPTIONS: { id: string; ms: number; key: TKey }[] = [
  { id: "forever", ms: 0, key: "projects.chatExpireForever" },
  { id: "10m", ms: 10 * 60 * 1000, key: "projects.chatExpire10m" },
  { id: "1h", ms: 60 * 60 * 1000, key: "projects.chatExpire1h" },
  { id: "24h", ms: 24 * 60 * 60 * 1000, key: "projects.chatExpire24h" },
  { id: "7d", ms: 7 * 24 * 60 * 60 * 1000, key: "projects.chatExpire7d" },
  { id: "30d", ms: 30 * 24 * 60 * 60 * 1000, key: "projects.chatExpire30d" },
];

interface PendingFile {
  key: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read"));
    reader.readAsDataURL(file);
  });
}

function formatRemaining(expiresAt: string, lang: string): string {
  const diff = Math.max(0, Date.parse(expiresAt) - Date.now());
  const mins = Math.max(1, Math.ceil(diff / 60000));
  let value = mins;
  let unit: "minute" | "hour" | "day" = "minute";
  if (mins >= 24 * 60) {
    value = Math.ceil(mins / (24 * 60));
    unit = "day";
  } else if (mins >= 60) {
    value = Math.ceil(mins / 60);
    unit = "hour";
  }
  try {
    return new Intl.NumberFormat(intlLocale(lang as never), {
      style: "unit",
      unit,
      unitDisplay: "narrow",
    }).format(value);
  } catch {
    return `${value} ${unit === "minute" ? "min" : unit === "hour" ? "h" : "d"}`;
  }
}

export function ProjectChatModal({
  open,
  projectId,
  onClose,
}: {
  open: boolean;
  projectId: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const session = useAuthStore((s) => s.session);
  const toast = useUiStore((s) => s.toast);
  const doc = useCollabStore((s) =>
    projectId ? s.docs.find((d) => d.id === projectId) ?? null : null,
  );
  const [text, setText] = useState("");
  const [color, setColor] = useState<string>(STICKY_PALETTE[0].bg);
  const [expiry, setExpiry] = useState("forever");
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setText("");
    setError(false);
    setSending(false);
    setPending([]);
    setExpiry("forever");
    setColor(STICKY_PALETTE[Math.floor(Math.random() * STICKY_PALETTE.length)].bg);
  }, [open, projectId]);

  const notes = useMemo(
    () => [...(doc?.chat ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [doc?.chat],
  );

  if (!projectId) return null;

  const selfEmail = session?.email.toLowerCase() ?? "";
  const canPost =
    !!session &&
    !!doc &&
    (doc.ownerId === session.userId ||
      doc.members.some(
        (m) => m.email.toLowerCase() === selfEmail && m.status === "accepted",
      ));
  const canDelete = (note: ProjectChatNote) =>
    !!session &&
    (doc?.ownerId === session.userId || note.authorEmail.toLowerCase() === selfEmail);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    let slots = MAX_CHAT_FILES_PER_NOTE - pending.length;
    let warnedLimit = false;
    for (const file of files) {
      if (slots <= 0) {
        if (!warnedLimit) {
          toast(
            t("projects.chatFilesLimit", { count: MAX_CHAT_FILES_PER_NOTE }),
            "error",
          );
          warnedLimit = true;
        }
        break;
      }
      if (file.size > MAX_CHAT_FILE_BYTES) {
        toast(
          t("projects.chatFileTooBig", {
            size: formatChatBytes(MAX_CHAT_FILE_BYTES),
          }),
          "error",
        );
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        slots -= 1;
        setPending((prev) => [
          ...prev,
          {
            key: newId("pf"),
            name: file.name,
            type: file.type || "application/octet-stream",
            size: file.size,
            dataUrl,
          },
        ]);
      } catch {
        toast(t("projects.chatFileError"), "error");
      }
    }
  };

  const send = async () => {
    const content = text.trim();
    if ((!content && pending.length === 0) || sending) return;
    setSending(true);
    setError(false);
    try {
      const option = EXPIRY_OPTIONS.find((o) => o.id === expiry) ?? EXPIRY_OPTIONS[0];
      const expiresAt =
        option.ms > 0 ? new Date(Date.now() + option.ms).toISOString() : null;
      const attachments = pending.map((f) => ({
        name: f.name,
        type: f.type,
        size: f.size,
        dataUrl: f.dataUrl,
        expiresAt,
      }));
      await useCollabStore.getState().sendChatNote(projectId, content, color, attachments);
      setText("");
      setPending([]);
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  };

  const removeNote = async (noteId: string) => {
    setError(false);
    try {
      await useCollabStore.getState().removeChatNote(projectId, noteId);
    } catch {
      setError(true);
    }
  };

  const handleDownload = async (dataUrl: string, name: string) => {
    try {
      const savedPath = await saveFileDataUrl(dataUrl, name);
      if (savedPath) toast(t("projects.chatSaved", { path: savedPath }), "success");
    } catch {
      toast(t("projects.chatDownloadError"), "error");
    }
  };

  const participants = doc
    ? [
        { key: "owner", label: doc.ownerName || doc.ownerEmail, email: doc.ownerEmail },
        ...doc.members
          .filter((m) => m.status === "accepted")
          .map((m) => ({ key: m.id, label: m.email, email: m.email })),
      ]
    : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={doc ? `${t("projects.chat")} · ${doc.name}` : t("projects.chat")}
      widthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-[16px] border border-white/[0.07] bg-gradient-to-br from-amber-400/[0.12] via-white/[0.03] to-transparent p-4">
          <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-amber-300/20 blur-2xl" />
          <div className="relative flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-amber-300/20 text-amber-300 shadow-[0_10px_24px_-14px_#fbbf24]">
              <StickyNote size={21} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold tracking-tight">
                {doc?.name ?? t("projects.chat")}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">{t("projects.chatHint")}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-muted">
                <MessageSquare size={11} /> {t("projects.chatCount", { count: notes.length })}
              </span>
              {participants.length > 0 && (
                <span
                  title={participants.map((p) => p.label).join(", ")}
                  className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-muted"
                >
                  <Users size={11} /> {participants.length}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="max-h-[44vh] min-h-[200px] overflow-y-auto rounded-[16px] border border-white/[0.07] bg-black/[0.16] p-4">
          {notes.length === 0 ? (
            <div className="flex h-full min-h-[168px] flex-col items-center justify-center px-4 text-center">
              <div className="relative mb-3 flex h-14 w-14 rotate-[-4deg] items-center justify-center rounded-[6px] bg-[#fde68a] text-[#713f12] shadow-[0_14px_28px_-12px_rgba(0,0,0,0.7)]">
                <span className="absolute -top-2 left-1/2 h-3.5 w-10 -translate-x-1/2 rounded-[1px] bg-white/50" />
                <StickyNote size={22} />
              </div>
              <p className="text-sm font-medium">{t("projects.chatEmpty")}</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
                {t("projects.chatEmptyHint")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {notes.map((note) => {
                const safeColor = STICKY_PALETTE.some(
                  (c) => c.bg.toLowerCase() === note.color.toLowerCase(),
                )
                  ? note.color
                  : STICKY_PALETTE[0].bg;
                const ink = stickyInk(safeColor);
                const mine = note.authorEmail.toLowerCase() === selfEmail;
                const attachments = note.attachments ?? [];
                return (
                  <div
                    key={note.id}
                    className="group relative flex min-w-0 flex-col rounded-[4px] p-3 pb-2.5 text-[12px] leading-relaxed transition-transform duration-200 hover:z-10 hover:scale-[1.02]"
                    style={{
                      backgroundColor: safeColor,
                      color: ink,
                      transform: `rotate(${noteRotation(note.id)}deg)`,
                      boxShadow:
                        "0 14px 26px -14px rgba(0,0,0,0.65), 0 2px 4px -2px rgba(0,0,0,0.35)",
                    }}
                  >
                    <span className="absolute -top-2 left-1/2 h-3.5 w-12 -translate-x-1/2 rotate-[-1.5deg] rounded-[1px] bg-white/45 shadow-sm backdrop-blur-[1px]" />
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black/15 text-[9px] font-bold uppercase">
                        {(note.authorName || note.authorEmail || "?").slice(0, 1)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[11px] font-semibold">
                        {note.authorName || note.authorEmail}
                        {mine && (
                          <span className="ml-1 rounded bg-black/10 px-1 py-px text-[8px] font-semibold uppercase tracking-wide">
                            {t("projects.chatYou")}
                          </span>
                        )}
                      </span>
                      {canDelete(note) && (
                        <button
                          type="button"
                          title={t("projects.chatDelete")}
                          aria-label={t("projects.chatDelete")}
                          onClick={() => void removeNote(note.id)}
                          className="shrink-0 rounded-md p-0.5 opacity-45 transition hover:bg-black/10 hover:opacity-100"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>

                    {attachments.length > 0 && (
                      <div className="mb-2 space-y-1.5">
                        {attachments.map((att) => {
                          const isImage =
                            att.type.startsWith("image/") &&
                            att.dataUrl.startsWith("data:image/") &&
                            !att.dataUrl.startsWith("data:image/svg");
                          const expiryText = att.expiresAt
                            ? t("projects.chatExpiresIn", {
                                time: formatRemaining(att.expiresAt, lang),
                              })
                            : t("projects.chatExpireForever");
                          return isImage ? (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => void handleDownload(att.dataUrl, att.name)}
                              title={`${t("projects.chatDownload")} · ${att.name} · ${expiryText}`}
                              className="group/att relative block w-full cursor-pointer overflow-hidden rounded-md border border-black/10 bg-black/5 text-left"
                            >
                              <img
                                src={att.dataUrl}
                                alt={att.name}
                                className="h-20 w-full object-cover transition group-hover/att:scale-[1.03]"
                              />
                              <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded bg-black/55 text-white opacity-0 transition group-hover/att:opacity-100">
                                <Download size={10} />
                              </span>
                              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/55 px-1.5 py-1 text-[8px] font-medium text-white">
                                <span className="truncate">{att.name}</span>
                                <span className="flex shrink-0 items-center gap-0.5">
                                  <Clock size={8} />
                                  {att.expiresAt ? formatRemaining(att.expiresAt, lang) : "∞"}
                                </span>
                              </span>
                            </button>
                          ) : (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => void handleDownload(att.dataUrl, att.name)}
                              title={`${t("projects.chatDownload")} · ${att.name} · ${expiryText}`}
                              className="flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-black/10 bg-black/[0.06] px-2 py-1.5 text-left transition hover:bg-black/10"
                            >
                              <FileText size={14} className="shrink-0 opacity-70" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[10px] font-semibold">
                                  {att.name}
                                </span>
                                <span className="block truncate text-[8px] opacity-75">
                                  {formatChatBytes(att.size)} · {expiryText}
                                </span>
                              </span>
                              <Download size={12} className="shrink-0 opacity-60" />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {note.text && (
                      <p className="whitespace-pre-wrap break-words text-[12px] leading-snug">
                        {note.text}
                      </p>
                    )}
                    <span className="mt-2 block text-right text-[9px] font-medium opacity-60">
                      {formatTimeAgo(note.createdAt, lang)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {canPost ? (
          <div className="rounded-[16px] border border-white/[0.08] bg-white/[0.035] p-3">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                {t("projects.chatColor")}
              </span>
              {STICKY_PALETTE.map((c) => (
                <button
                  key={c.bg}
                  type="button"
                  aria-label={c.bg}
                  aria-pressed={color === c.bg}
                  onClick={() => setColor(c.bg)}
                  className={`h-5 w-5 rounded-md transition ${
                    color === c.bg
                      ? "scale-110 ring-2 ring-white/70 ring-offset-2 ring-offset-[rgb(var(--c-surface))]"
                      : "opacity-70 hover:scale-105 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c.bg }}
                />
              ))}
              <span className="mx-1 h-4 w-px bg-white/[0.08]" />
              <button
                type="button"
                title={t("projects.chatAttach")}
                disabled={pending.length >= MAX_CHAT_FILES_PER_NOTE || sending}
                onClick={() => fileInputRef.current?.click()}
                className="flex h-6 items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.04] px-2 text-[10px] font-medium text-muted transition hover:border-amber-300/40 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Paperclip size={11} />
                {t("projects.chatAttach")}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <label className="ml-auto flex items-center gap-1 text-[10px] text-muted">
                <Clock size={11} />
                {t("projects.chatExpiry")}
                <select
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="rounded-md border border-white/[0.09] px-1.5 py-1 text-[10px] font-medium text-content outline-none"
                  style={{ backgroundColor: "rgb(var(--c-elevated))" }}
                >
                  {EXPIRY_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {t(o.key)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {pending.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {pending.map((f) => (
                  <span
                    key={f.key}
                    className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.05] px-2 py-1 text-[10px]"
                  >
                    {f.type.startsWith("image/") ? (
                      <img
                        src={f.dataUrl}
                        alt={f.name}
                        className="h-5 w-5 rounded object-cover"
                      />
                    ) : (
                      <FileText size={12} className="text-muted" />
                    )}
                    <span className="max-w-[140px] truncate font-medium">{f.name}</span>
                    <span className="text-[9px] text-muted">{formatChatBytes(f.size)}</span>
                    <button
                      type="button"
                      aria-label={t("projects.chatRemoveFile")}
                      title={t("projects.chatRemoveFile")}
                      onClick={() => setPending((prev) => prev.filter((x) => x.key !== f.key))}
                      className="rounded p-0.5 text-muted transition hover:bg-white/[0.08] hover:text-content"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={2}
                maxLength={1200}
                placeholder={t("projects.chatPlaceholder")}
                className="input min-h-[46px] flex-1 resize-none"
              />
              <Button
                icon={<Send size={14} />}
                onClick={() => void send()}
                disabled={(!text.trim() && pending.length === 0) || sending}
              >
                {t("projects.chatSend")}
              </Button>
            </div>
            {session && (
              <p className="mt-1.5 text-right text-[10px] text-muted">
                {t("projects.chatAs", { name: session.username })}
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 text-xs text-muted">
            {t("projects.chatNoAccess")}
          </p>
        )}

        {error && <p className="text-[11px] text-red-400">{t("projects.chatError")}</p>}
      </div>
    </Modal>
  );
}
