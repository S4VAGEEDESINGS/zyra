import { create } from "zustand";
import type {
  CollabRole,
  PresencePeer,
  Project,
  ProjectCard,
  ProjectChatNote,
  ProjectMember,
  SharedProjectDoc,
} from "../types";
import { getActiveSession } from "../sync/syncEngine";
import { getCollabProvider } from "../sync/collabEngine";
import { CollabError } from "../sync/collab";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { repo } from "../lib/repo";
import {
  nextChatExpiry,
  pruneExpiredChat,
  type ChatAttachmentInput,
} from "../lib/projectChat";
import {
  appendActivity,
  diffCardActivities,
  makeActivity,
  type ActivityActor,
} from "../lib/projectActivity";
import { translate } from "../lib/i18n";
import { playChime } from "../lib/notify";
import { useSettingsStore } from "./settingsStore";
import { pushNotification } from "./notificationStore";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface CollabState {
  docs: SharedProjectDoc[];
  presence: Record<string, PresencePeer[]>;
  loaded: boolean;
  loading: boolean;
  load: () => Promise<void>;
  watchPresence: (projectId: string) => Promise<() => void>;
  invite: (
    project: Project,
    localCards: ProjectCard[],
    email: string,
    role: CollabRole,
  ) => Promise<void>;
  removeMember: (projectId: string, memberId: string) => Promise<void>;
  setMemberRole: (projectId: string, memberId: string, role: CollabRole) => Promise<void>;
  acceptInvite: (projectId: string) => Promise<void>;
  declineInvite: (projectId: string) => Promise<void>;
  syncOwned: (project: Project, cards: ProjectCard[]) => Promise<void>;
  saveCards: (projectId: string, cards: ProjectCard[]) => Promise<void>;
  sendChatNote: (
    projectId: string,
    text: string,
    color: string,
    attachments?: ChatAttachmentInput[],
  ) => Promise<void>;
  removeChatNote: (projectId: string, noteId: string) => Promise<void>;
  removeSharedDoc: (projectId: string) => Promise<void>;
}

function upsertDoc(docs: SharedProjectDoc[], doc: SharedProjectDoc): SharedProjectDoc[] {
  const exists = docs.some((d) => d.id === doc.id);
  return exists ? docs.map((d) => (d.id === doc.id ? doc : d)) : [...docs, doc];
}

function requireSession() {
  const session = getActiveSession();
  if (!session) throw new CollabError("no_session");
  return session;
}

function actorFrom(session: NonNullable<ReturnType<typeof getActiveSession>>): ActivityActor {
  return {
    id: session.userId,
    name: session.username,
    email: session.email.toLowerCase(),
  };
}

async function notifyNewInvites(docs: SharedProjectDoc[]): Promise<void> {
  const session = getActiveSession();
  if (!session) return;
  const email = session.email.toLowerCase();
  const pending = docs.filter(
    (d) =>
      d.ownerId !== session.userId &&
      d.members.some((m) => m.email.toLowerCase() === email && m.status === "pending"),
  );
  if (pending.length === 0) return;
  const raw = await repo.getMeta("notif:seenInvites");
  let seen: string[] = [];
  try {
    seen = raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    seen = [];
  }
  const seenSet = new Set(seen);
  let changed = false;
  const title = translate(useSettingsStore.getState().settings.language, "projects.invites");
  for (const doc of pending) {
    if (seenSet.has(doc.id)) continue;
    await pushNotification({
      kind: "invite",
      title,
      body: `${doc.ownerName} · ${doc.name}`,
      refId: doc.id,
    });
    seenSet.add(doc.id);
    changed = true;
  }
  if (changed) {
    await repo.setMeta("notif:seenInvites", JSON.stringify([...seenSet]));
    if (useSettingsStore.getState().settings.soundsEnabled) void playChime("reminder");
  }
}

function parseSeen(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw) as unknown;
    return new Set(
      Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [],
    );
  } catch {
    return new Set();
  }
}

async function notifyNewChatNotes(docs: SharedProjectDoc[]): Promise<void> {
  const session = getActiveSession();
  if (!session) return;
  const email = session.email.toLowerCase();
  const lang = useSettingsStore.getState().settings.language;
  const seen = parseSeen(await repo.getMeta("notif:seenProjectNotes"));
  let changed = false;
  for (const doc of docs) {
    const notes = doc.chat ?? [];
    if (notes.length === 0) continue;
    const accepted =
      doc.ownerId === session.userId ||
      doc.members.some(
        (m) => m.email.toLowerCase() === email && m.status === "accepted",
      );
    const unseen = notes.filter((n) => !seen.has(n.id));
    if (unseen.length === 0) continue;
    for (const n of unseen) seen.add(n.id);
    if (!accepted) continue;
    // Only ping once per refresh batch with the newest note from someone else.
    const fromOthers = unseen.filter((n) => n.authorEmail.toLowerCase() !== email);
    if (fromOthers.length === 0) continue;
    const latest = fromOthers[fromOthers.length - 1];
    const textPreview =
      latest.text.trim() ||
      (latest.attachments?.length
        ? `📎 ${latest.attachments[0].name}`
        : "");
    await pushNotification({
      kind: "project",
      title: translate(lang, "projects.chatNotifyTitle", { project: doc.name }),
      body: `${latest.authorName || latest.authorEmail}: ${textPreview.slice(0, 160)}`,
      refId: doc.id,
    });
    changed = true;
  }
  if (changed) {
    await repo.setMeta(
      "notif:seenProjectNotes",
      JSON.stringify([...seen].slice(-800)),
    );
    if (useSettingsStore.getState().settings.soundsEnabled) void playChime("reminder");
  } else {
    // Persist newly seen own notes as well (avoids rescanning every time).
    await repo.setMeta(
      "notif:seenProjectNotes",
      JSON.stringify([...seen].slice(-800)),
    );
  }
}

async function fetchFreshDoc(
  projectId: string,
  fallback: SharedProjectDoc,
): Promise<SharedProjectDoc> {
  try {
    const fresh = await getCollabProvider().fetchDoc(projectId);
    return fresh ?? fallback;
  } catch {
    return fallback;
  }
}

const docSubs = new Map<string, () => void>();
let inboxUnsub: (() => void) | null = null;
let inboxEmail: string | null = null;
let pruneTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleChatPrune(docs: SharedProjectDoc[]): void {
  if (pruneTimer !== null) {
    clearTimeout(pruneTimer);
    pruneTimer = null;
  }
  let soonest: number | null = null;
  for (const doc of docs) {
    const t = nextChatExpiry(doc.chat, Date.now());
    if (t !== null && (soonest === null || t < soonest)) soonest = t;
  }
  if (soonest === null) return;
  const delay = Math.max(1000, soonest - Date.now() + 250);
  pruneTimer = setTimeout(() => {
    pruneTimer = null;
    void pruneExpiredChatDocs();
  }, delay);
}

async function pruneExpiredChatDocs(): Promise<void> {
  const session = getActiveSession();
  const docs = useCollabStore.getState().docs;
  if (!session) {
    scheduleChatPrune([]);
    return;
  }
  const email = session.email.toLowerCase();
  let changed = false;
  let nextDocs = docs;
  for (const doc of docs) {
    const allowed =
      doc.ownerId === session.userId ||
      doc.members.some(
        (m) => m.email.toLowerCase() === email && m.status === "accepted",
      );
    if (!allowed) continue;
    let base: SharedProjectDoc;
    try {
      base = await fetchFreshDoc(doc.id, doc);
    } catch {
      base = doc;
    }
    const pruned = pruneExpiredChat(base.chat, Date.now());
    if (!pruned.changed) continue;
    const next: SharedProjectDoc = {
      ...base,
      chat: pruned.chat,
      updatedAt: nowISO(),
    };
    try {
      await getCollabProvider().saveDoc(next);
      nextDocs = upsertDoc(nextDocs, next);
      changed = true;
    } catch {
      /* retry on next schedule/refresh */
    }
  }
  if (changed) {
    useCollabStore.setState({ docs: nextDocs });
    void notifyNewChatNotes(nextDocs);
  }
  scheduleChatPrune(useCollabStore.getState().docs);
}

async function refreshDoc(projectId: string): Promise<void> {
  try {
    const fresh = await getCollabProvider().fetchDoc(projectId);
    const current = useCollabStore.getState().docs.find((d) => d.id === projectId);
    if (!fresh) {
      if (current) {
        dropDocSubscription(projectId);
        useCollabStore.setState({
          docs: useCollabStore.getState().docs.filter((d) => d.id !== projectId),
        });
      }
      return;
    }
    if (current && current.updatedAt === fresh.updatedAt) return;
    const docs = upsertDoc(useCollabStore.getState().docs, fresh);
    useCollabStore.setState({ docs });
    scheduleChatPrune(docs);
    void notifyNewInvites([fresh]);
    void notifyNewChatNotes([fresh]);
  } catch {
    /* polling fallback will catch up */
  }
}

async function ensureDocSubscription(projectId: string): Promise<void> {
  if (docSubs.has(projectId)) return;
  try {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = await getCollabProvider().subscribeDocChanges(projectId, () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        void refreshDoc(projectId);
      }, 60);
    });
    docSubs.set(projectId, () => {
      if (timer !== null) clearTimeout(timer);
      unsub();
    });
  } catch {
    /* polling fallback will catch up */
  }
}

function dropDocSubscription(projectId: string): void {
  const cleanup = docSubs.get(projectId);
  if (cleanup) {
    docSubs.delete(projectId);
    try {
      cleanup();
    } catch {
      /* ignore */
    }
  }
}

async function syncSubscriptions(docs: SharedProjectDoc[]): Promise<void> {
  const session = getActiveSession();
  if (!session) {
    for (const cleanup of docSubs.values()) cleanup();
    docSubs.clear();
    if (inboxUnsub) {
      inboxUnsub();
      inboxUnsub = null;
      inboxEmail = null;
    }
    return;
  }
  const email = session.email.toLowerCase();
  if (inboxEmail !== email || !inboxUnsub) {
    if (inboxUnsub) inboxUnsub();
    inboxUnsub = null;
    try {
      inboxUnsub = await getCollabProvider().subscribeInvites(email, () => {
        void useCollabStore.getState().load();
      });
      inboxEmail = email;
    } catch {
      inboxEmail = null;
    }
  }
  const ids = new Set(docs.map((d) => d.id));
  for (const [id] of [...docSubs.entries()]) {
    if (!ids.has(id)) dropDocSubscription(id);
  }
  for (const doc of docs) await ensureDocSubscription(doc.id);
}

export const useCollabStore = create<CollabState>((set, get) => ({
  docs: [],
  presence: {},
  loaded: false,
  loading: false,

  async watchPresence(projectId) {
    const session = getActiveSession();
    if (!session) return () => {};
    const me: PresencePeer = {
      id: session.userId,
      name: session.username,
      email: session.email,
      color: "#34d399",
      lastSeen: nowISO(),
    };
    try {
      return await getCollabProvider().watchPresence(projectId, me, (peers) => {
        set((state) => ({
          presence: { ...state.presence, [projectId]: peers },
        }));
      });
    } catch (err) {
      console.warn("Presence failed", err);
      return () => {};
    }
  },

  async load() {
    set({ loading: true });
    try {
      if (!getActiveSession()) {
        set({ docs: [], loaded: true, loading: false });
        scheduleChatPrune([]);
        await syncSubscriptions([]);
        return;
      }
      const docs = await getCollabProvider().listDocs();
      set({ docs, loaded: true, loading: false });
      scheduleChatPrune(docs);
      await pruneExpiredChatDocs();
      const latestDocs = get().docs;
      await notifyNewInvites(latestDocs);
      await notifyNewChatNotes(latestDocs);
      await syncSubscriptions(latestDocs);
    } catch (err) {
      console.warn("Collab load failed", err);
      set({ loading: false, loaded: true });
    }
  },

  async invite(project, localCards, rawEmail, role) {
    const session = requireSession();
    const email = rawEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new CollabError("invalid_email");
    if (email === session.email.toLowerCase()) throw new CollabError("invite_self");

    const existing = get().docs.find((d) => d.id === project.id);
    let doc: SharedProjectDoc;
    if (existing) {
      if (existing.members.some((m) => m.email.toLowerCase() === email)) {
        throw new CollabError("already_member");
      }
      doc = { ...existing, updatedAt: nowISO() };
    } else {
      doc = {
        id: project.id,
        ownerId: session.userId,
        ownerName: session.username,
        ownerEmail: session.email,
        name: project.name,
        description: project.description,
        color: project.color,
        members: [],
        cards: localCards.filter((c) => c.projectId === project.id),
        updatedAt: nowISO(),
      };
    }
    const member: ProjectMember = {
      id: newId("member"),
      email,
      role,
      status: "pending",
      userId: null,
      createdAt: nowISO(),
    };
    doc = { ...doc, members: [...doc.members, member] };
    doc = appendActivity(doc, [
      makeActivity(actorFrom(session), "member_invited", member.email, member.role),
    ]);
    await getCollabProvider().saveDoc(doc);
    set({ docs: upsertDoc(get().docs, doc) });
    await ensureDocSubscription(project.id);
    try {
      await getCollabProvider().notifyInvite(email);
    } catch {
      /* invite still persisted; the other user will see it on next load */
    }
  },

  async removeMember(projectId, memberId) {
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const session = getActiveSession();
    const target = doc.members.find((m) => m.id === memberId);
    let next: SharedProjectDoc = {
      ...doc,
      members: doc.members.filter((m) => m.id !== memberId),
      updatedAt: nowISO(),
    };
    if (session && target) {
      next = appendActivity(next, [
        makeActivity(actorFrom(session), "member_removed", target.email),
      ]);
    }
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async setMemberRole(projectId, memberId, role) {
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const session = getActiveSession();
    const target = doc.members.find((m) => m.id === memberId);
    let next: SharedProjectDoc = {
      ...doc,
      members: doc.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
      updatedAt: nowISO(),
    };
    if (session && target) {
      next = appendActivity(next, [
        makeActivity(actorFrom(session), "member_role", target.email, role),
      ]);
    }
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async acceptInvite(projectId) {
    const session = requireSession();
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) throw new CollabError("not_found");
    const email = session.email.toLowerCase();
    let next: SharedProjectDoc = {
      ...doc,
      members: doc.members.map((m) =>
        m.email.toLowerCase() === email && m.status === "pending"
          ? { ...m, status: "accepted", userId: session.userId }
          : m,
      ),
      updatedAt: nowISO(),
    };
    next = appendActivity(next, [makeActivity(actorFrom(session), "member_joined")]);
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async declineInvite(projectId) {
    const session = requireSession();
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const email = session.email.toLowerCase();
    const next: SharedProjectDoc = {
      ...doc,
      members: doc.members.filter((m) => m.email.toLowerCase() !== email),
      updatedAt: nowISO(),
    };
    await getCollabProvider().saveDoc(next);
    set({ docs: get().docs.filter((d) => d.id !== projectId) });
    dropDocSubscription(projectId);
  },

  async syncOwned(project, cards) {
    const doc = get().docs.find((d) => d.id === project.id);
    if (!doc) return;
    const base = await fetchFreshDoc(project.id, doc);
    let next: SharedProjectDoc = {
      ...base,
      name: project.name,
      description: project.description,
      color: project.color,
      cards: cards.filter((c) => c.projectId === project.id),
      updatedAt: nowISO(),
    };
    const session = getActiveSession();
    const detailsChanged =
      base.name !== project.name ||
      base.description !== project.description ||
      base.color !== project.color;
    if (session && detailsChanged) {
      next = appendActivity(next, [
        makeActivity(actorFrom(session), "project_updated"),
      ]);
    }
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async saveCards(projectId, cards) {
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const base = await fetchFreshDoc(projectId, doc);
    const nextCards = cards.filter((c) => c.projectId === projectId);
    let next: SharedProjectDoc = {
      ...base,
      cards: nextCards,
      updatedAt: nowISO(),
    };
    const session = getActiveSession();
    if (session) {
      const entries = diffCardActivities(base.cards, nextCards, actorFrom(session));
      next = appendActivity(next, entries);
    }
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async sendChatNote(projectId, text, color, attachments) {
    const session = requireSession();
    const content = text.trim();
    const files = (attachments ?? []).map((a) => ({
      id: newId("catt"),
      name: a.name,
      type: a.type,
      size: a.size,
      dataUrl: a.dataUrl,
      expiresAt: a.expiresAt,
    }));
    if (!content && files.length === 0) return;
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) throw new CollabError("not_found");
    const email = session.email.toLowerCase();
    const allowed =
      doc.ownerId === session.userId ||
      doc.members.some(
        (m) => m.email.toLowerCase() === email && m.status === "accepted",
      );
    if (!allowed) throw new CollabError("forbidden");
    const base = await fetchFreshDoc(projectId, doc);
    const note: ProjectChatNote = {
      id: newId("pnote"),
      authorId: session.userId,
      authorName: session.username,
      authorEmail: email,
      text: content.slice(0, 1200),
      color,
      ...(files.length > 0 ? { attachments: files } : {}),
      createdAt: nowISO(),
    };
    let next: SharedProjectDoc = {
      ...base,
      chat: [...(base.chat ?? []), note],
      updatedAt: nowISO(),
    };
    const actor = actorFrom(session);
    const activity =
      files.length > 0 && !content
        ? makeActivity(
            actor,
            "file_shared",
            files.length > 1
              ? `${files[0].name} +${files.length - 1}`
              : files[0].name,
          )
        : makeActivity(actor, "chat_note", content.slice(0, 80));
    next = appendActivity(next, [activity]);
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
    scheduleChatPrune(get().docs);
  },

  async removeChatNote(projectId, noteId) {
    const session = requireSession();
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const email = session.email.toLowerCase();
    const base = await fetchFreshDoc(projectId, doc);
    const notes = base.chat ?? [];
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const canDelete =
      base.ownerId === session.userId || target.authorEmail.toLowerCase() === email;
    if (!canDelete) throw new CollabError("forbidden");
    const next: SharedProjectDoc = {
      ...base,
      chat: notes.filter((n) => n.id !== noteId),
      updatedAt: nowISO(),
    };
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
    scheduleChatPrune(get().docs);
  },

  async removeSharedDoc(projectId) {
    await getCollabProvider().deleteDoc(projectId);
    set({ docs: get().docs.filter((d) => d.id !== projectId) });
    dropDocSubscription(projectId);
  },
}));
