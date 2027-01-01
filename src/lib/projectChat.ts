import type { ProjectChatAttachment, ProjectChatNote } from "../types";

export const MAX_CHAT_FILE_BYTES = 1024 * 1024;
export const MAX_CHAT_FILES_PER_NOTE = 3;

export interface ChatAttachmentInput {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  expiresAt: string | null;
}

export interface PruneChatResult {
  chat: ProjectChatNote[];
  changed: boolean;
}

export function isAttachmentExpired(
  attachment: Pick<ProjectChatAttachment, "expiresAt">,
  nowMs: number = Date.now(),
): boolean {
  if (!attachment.expiresAt) return false;
  const t = Date.parse(attachment.expiresAt);
  return Number.isFinite(t) && t <= nowMs;
}

export function pruneExpiredChat(
  chat: ProjectChatNote[] | undefined,
  nowMs: number = Date.now(),
): PruneChatResult {
  if (!chat || chat.length === 0) return { chat: chat ?? [], changed: false };
  let changed = false;
  const next: ProjectChatNote[] = [];
  for (const note of chat) {
    const attachments = note.attachments ?? [];
    if (attachments.length === 0) {
      next.push(note);
      continue;
    }
    const alive = attachments.filter((a) => !isAttachmentExpired(a, nowMs));
    const hasText = note.text.trim().length > 0;
    if (alive.length !== attachments.length) changed = true;
    if (alive.length === 0 && !hasText) {
      changed = true;
      continue;
    }
    if (alive.length === attachments.length) {
      next.push(note);
    } else {
      next.push({ ...note, attachments: alive });
    }
  }
  return { chat: next, changed };
}

export function nextChatExpiry(
  chat: ProjectChatNote[] | undefined,
  nowMs: number = Date.now(),
): number | null {
  let next: number | null = null;
  for (const note of chat ?? []) {
    for (const att of note.attachments ?? []) {
      if (!att.expiresAt) continue;
      const t = Date.parse(att.expiresAt);
      if (!Number.isFinite(t)) continue;
      if (t > nowMs && (next === null || t < next)) next = t;
    }
  }
  return next;
}

export function formatChatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
