import { create } from "zustand";
import type {
  CollabRole,
  PresencePeer,
  Project,
  ProjectCard,
  ProjectMember,
  SharedProjectDoc,
} from "../types";
import { getActiveSession } from "../sync/syncEngine";
import { getCollabProvider } from "../sync/collabEngine";
import { CollabError } from "../sync/collab";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { repo } from "../lib/repo";
import { translate } from "../lib/i18n";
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
  if (changed) await repo.setMeta("notif:seenInvites", JSON.stringify([...seenSet]));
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
      const docs = await getCollabProvider().listDocs();
      set({ docs, loaded: true, loading: false });
      await notifyNewInvites(docs);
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
    await getCollabProvider().saveDoc(doc);
    set({ docs: upsertDoc(get().docs, doc) });
  },

  async removeMember(projectId, memberId) {
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const next: SharedProjectDoc = {
      ...doc,
      members: doc.members.filter((m) => m.id !== memberId),
      updatedAt: nowISO(),
    };
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async setMemberRole(projectId, memberId, role) {
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const next: SharedProjectDoc = {
      ...doc,
      members: doc.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
      updatedAt: nowISO(),
    };
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async acceptInvite(projectId) {
    const session = requireSession();
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) throw new CollabError("not_found");
    const email = session.email.toLowerCase();
    const next: SharedProjectDoc = {
      ...doc,
      members: doc.members.map((m) =>
        m.email.toLowerCase() === email && m.status === "pending"
          ? { ...m, status: "accepted", userId: session.userId }
          : m,
      ),
      updatedAt: nowISO(),
    };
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
    set({ docs: upsertDoc(get().docs, next) });
  },

  async syncOwned(project, cards) {
    const doc = get().docs.find((d) => d.id === project.id);
    if (!doc) return;
    const next: SharedProjectDoc = {
      ...doc,
      name: project.name,
      description: project.description,
      color: project.color,
      cards: cards.filter((c) => c.projectId === project.id),
      updatedAt: nowISO(),
    };
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async saveCards(projectId, cards) {
    const doc = get().docs.find((d) => d.id === projectId);
    if (!doc) return;
    const next: SharedProjectDoc = {
      ...doc,
      cards: cards.filter((c) => c.projectId === projectId),
      updatedAt: nowISO(),
    };
    await getCollabProvider().saveDoc(next);
    set({ docs: upsertDoc(get().docs, next) });
  },

  async removeSharedDoc(projectId) {
    await getCollabProvider().deleteDoc(projectId);
    set({ docs: get().docs.filter((d) => d.id !== projectId) });
  },
}));
