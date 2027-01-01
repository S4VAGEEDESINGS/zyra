import type { PresencePeer, ProjectMember, SharedProjectDoc } from "../types";
import { repo } from "../lib/repo";
import { getActiveSession } from "./syncEngine";

export type CollabErrorCode =
  | "no_session"
  | "forbidden"
  | "invalid_email"
  | "already_member"
  | "invite_self"
  | "not_found"
  | "unknown";

export class CollabError extends Error {
  constructor(
    public code: CollabErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "CollabError";
  }
}

export interface CollabProvider {
  kind: "local" | "supabase";
  listDocs: () => Promise<SharedProjectDoc[]>;
  fetchDoc: (projectId: string) => Promise<SharedProjectDoc | null>;
  saveDoc: (doc: SharedProjectDoc) => Promise<void>;
  deleteDoc: (projectId: string) => Promise<void>;
  watchPresence: (
    projectId: string,
    me: PresencePeer,
    onPeers: (peers: PresencePeer[]) => void,
  ) => Promise<() => void>;
  subscribeDocChanges: (projectId: string, onChange: () => void) => Promise<() => void>;
  subscribeInvites: (email: string, onChange: () => void) => Promise<() => void>;
  notifyInvite: (email: string) => Promise<void>;
}

function docChannelName(projectId: string): string {
  return `zyra-collab:${projectId}`;
}

function inboxChannelName(email: string): string {
  return `zyra-inbox:${encodeURIComponent(email.trim().toLowerCase())}`;
}

function postLocalBroadcast(name: string): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const bc = new BroadcastChannel(name);
    bc.postMessage({ t: Date.now() });
    bc.close();
  } catch {
    /* ignore */
  }
}

function localChannelSubscription(name: string, onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  let bc: BroadcastChannel | null = null;
  try {
    bc = new BroadcastChannel(name);
    bc.onmessage = () => onChange();
  } catch {
    bc = null;
  }
  return () => {
    try {
      bc?.close();
    } catch {
      /* ignore */
    }
  };
}

const DOCS_KEY = "stub:collab:docs";

function isOwner(doc: SharedProjectDoc, userId: string): boolean {
  return doc.ownerId === userId;
}

function findMember(doc: SharedProjectDoc, email: string): ProjectMember | undefined {
  const normalized = email.trim().toLowerCase();
  return doc.members.find((m) => m.email.toLowerCase() === normalized);
}

function canSave(existing: SharedProjectDoc, next: SharedProjectDoc, userId: string, email: string): boolean {
  if (next.ownerId !== existing.ownerId) return false;
  if (isOwner(existing, userId)) return true;
  const member = findMember(existing, email);
  if (!member) return false;
  if (member.status === "pending") {
    // A pending invitee may only accept (status -> accepted) or decline (removed).
    const nextMember = findMember(next, email);
    if (!nextMember) return true;
    return (
      nextMember.status === "accepted" &&
      nextMember.role === member.role &&
      nextMember.id === member.id
    );
  }
  if (member.role === "viewer") {
    // Viewers may only post/remove chat notes: project metadata, members and cards stay untouched.
    return (
      next.ownerId === existing.ownerId &&
      next.ownerName === existing.ownerName &&
      next.ownerEmail === existing.ownerEmail &&
      next.name === existing.name &&
      next.description === existing.description &&
      next.color === existing.color &&
      JSON.stringify(next.members) === JSON.stringify(existing.members) &&
      JSON.stringify(next.cards) === JSON.stringify(existing.cards)
    );
  }
  if (member.role !== "editor") return false;
  // Editors can edit board content but cannot manage members or ownership.
  return (
    next.ownerEmail === existing.ownerEmail &&
    JSON.stringify(next.members) === JSON.stringify(existing.members)
  );
}

export class LocalStubCollabProvider implements CollabProvider {
  kind = "local" as const;

  private async readDocs(): Promise<Record<string, SharedProjectDoc>> {
    const raw = await repo.getMeta(DOCS_KEY);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, SharedProjectDoc>;
    } catch {
      return {};
    }
  }

  private async writeDocs(docs: Record<string, SharedProjectDoc>): Promise<void> {
    await repo.setMeta(DOCS_KEY, JSON.stringify(docs));
  }

  async listDocs(): Promise<SharedProjectDoc[]> {
    const session = getActiveSession();
    if (!session) return [];
    const docs = await this.readDocs();
    const email = session.email.toLowerCase();
    return Object.values(docs).filter(
      (doc) =>
        doc.ownerId === session.userId ||
        doc.members.some((m) => m.email.toLowerCase() === email),
    );
  }

  async fetchDoc(projectId: string): Promise<SharedProjectDoc | null> {
    const docs = await this.readDocs();
    return docs[projectId] ?? null;
  }

  async saveDoc(doc: SharedProjectDoc): Promise<void> {
    const session = getActiveSession();
    if (!session) throw new CollabError("no_session");
    const docs = await this.readDocs();
    const existing = docs[doc.id];
    if (!existing) {
      if (doc.ownerId !== session.userId) throw new CollabError("forbidden");
    } else if (!canSave(existing, doc, session.userId, session.email)) {
      throw new CollabError("forbidden");
    }
    docs[doc.id] = doc;
    await this.writeDocs(docs);
    postLocalBroadcast(docChannelName(doc.id));
  }

  async subscribeDocChanges(projectId: string, onChange: () => void): Promise<() => void> {
    return localChannelSubscription(docChannelName(projectId), onChange);
  }

  async subscribeInvites(email: string, onChange: () => void): Promise<() => void> {
    return localChannelSubscription(inboxChannelName(email), onChange);
  }

  async notifyInvite(email: string): Promise<void> {
    postLocalBroadcast(inboxChannelName(email));
  }

  async deleteDoc(projectId: string): Promise<void> {
    const session = getActiveSession();
    if (!session) throw new CollabError("no_session");
    const docs = await this.readDocs();
    const existing = docs[projectId];
    if (!existing) return;
    if (!isOwner(existing, session.userId)) throw new CollabError("forbidden");
    delete docs[projectId];
    await this.writeDocs(docs);
  }

  async watchPresence(
    projectId: string,
    me: PresencePeer,
    onPeers: (peers: PresencePeer[]) => void,
  ): Promise<() => void> {
    const key = `stub:presence:${projectId}`;
    const STALE_MS = 45000;
    const read = async (): Promise<Record<string, PresencePeer>> => {
      const raw = await repo.getMeta(key);
      if (!raw) return {};
      try {
        return JSON.parse(raw) as Record<string, PresencePeer>;
      } catch {
        return {};
      }
    };
    const write = async (entries: Record<string, PresencePeer>) => {
      await repo.setMeta(key, JSON.stringify(entries));
    };
    const tick = async (announce: boolean) => {
      const now = Date.now();
      const all = await read();
      for (const k of Object.keys(all)) {
        if (now - new Date(all[k].lastSeen).getTime() > STALE_MS) delete all[k];
      }
      if (announce) all[me.id] = { ...me, lastSeen: new Date().toISOString() };
      await write(all);
      onPeers(
        Object.values(all).filter(
          (p) =>
            p.id !== me.id &&
            now - new Date(p.lastSeen).getTime() <= STALE_MS,
        ),
      );
    };
    await tick(true);
    const iv =
      typeof window !== "undefined"
        ? window.setInterval(() => {
            void tick(true);
          }, 12000)
        : null;
    return () => {
      if (iv !== null) window.clearInterval(iv);
      void (async () => {
        const all = await read();
        delete all[me.id];
        await write(all);
      })();
    };
  }
}
