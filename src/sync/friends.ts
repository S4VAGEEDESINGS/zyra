import { repo } from "../lib/repo";
import { newId } from "../lib/ids";
import { nowISO } from "../lib/date";
import { getActiveSession } from "./syncEngine";

export interface FriendUser {
  id: string;
  email: string;
  username: string;
}

export interface Friendship {
  id: string;
  pairKey: string;
  requesterId: string;
  requesterEmail: string;
  requesterName: string;
  addresseeId: string;
  addresseeEmail: string;
  addresseeName: string;
  status: "pending" | "accepted";
  createdAt: string;
  updatedAt: string;
}

export interface FriendMessage {
  id: string;
  pairKey: string;
  senderId: string;
  senderEmail: string;
  senderName: string;
  recipientId: string;
  recipientEmail: string;
  content: string;
  createdAt: string;
  readAt: string | null;
}

export type FriendsErrorCode =
  | "no_session"
  | "not_found"
  | "already"
  | "self"
  | "forbidden"
  | "unknown";

export class FriendsError extends Error {
  constructor(
    public code: FriendsErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "FriendsError";
  }
}

export function pairKeyFor(a: string, b: string): string {
  return [a, b].sort().join(":");
}

export function friendPeer(friendship: Friendship, myId: string): FriendUser | null {
  if (friendship.requesterId === myId) {
    return {
      id: friendship.addresseeId,
      email: friendship.addresseeEmail,
      username: friendship.addresseeName || friendship.addresseeEmail.split("@")[0],
    };
  }
  if (friendship.addresseeId === myId) {
    return {
      id: friendship.requesterId,
      email: friendship.requesterEmail,
      username: friendship.requesterName || friendship.requesterEmail.split("@")[0],
    };
  }
  return null;
}

export interface FriendsProvider {
  kind: "local" | "supabase";
  searchUsers: (query: string) => Promise<FriendUser[]>;
  listFriendships: () => Promise<Friendship[]>;
  sendRequest: (user: FriendUser) => Promise<Friendship>;
  acceptRequest: (id: string) => Promise<void>;
  declineRequest: (id: string) => Promise<void>;
  removeFriendship: (id: string) => Promise<void>;
  listMessages: () => Promise<FriendMessage[]>;
  sendMessage: (friend: FriendUser, content: string) => Promise<FriendMessage>;
  markRead: (friendId: string) => Promise<void>;
  subscribeInbox: (email: string, onChange: () => void) => Promise<() => void>;
  subscribeChat: (pairKey: string, onChange: () => void) => Promise<() => void>;
  notifyInbox: (email: string) => Promise<void>;
  notifyChat: (pairKey: string) => Promise<void>;
}

export function friendsInboxChannel(email: string): string {
  return `zyra-friends:${encodeURIComponent(email.trim().toLowerCase())}`;
}

export function friendsChatChannel(pairKey: string): string {
  return `zyra-chat:${pairKey}`;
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

function requireSession() {
  const session = getActiveSession();
  if (!session) throw new FriendsError("no_session");
  return session;
}

const FRIENDS_KEY = "stub:friends:rows";
const MESSAGES_KEY = "stub:chat:rows";
const USERS_KEY = "stub:users";

interface StubAccount {
  userId: string;
  email: string;
  username: string;
}

export class LocalStubFriendsProvider implements FriendsProvider {
  kind = "local" as const;

  private async readFriendships(): Promise<Friendship[]> {
    const raw = await repo.getMeta(FRIENDS_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as Friendship[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private async writeFriendships(rows: Friendship[]): Promise<void> {
    await repo.setMeta(FRIENDS_KEY, JSON.stringify(rows));
  }

  private async readMessages(): Promise<FriendMessage[]> {
    const raw = await repo.getMeta(MESSAGES_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as FriendMessage[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private async writeMessages(rows: FriendMessage[]): Promise<void> {
    await repo.setMeta(MESSAGES_KEY, JSON.stringify(rows));
  }

  private async readAccounts(): Promise<StubAccount[]> {
    const raw = await repo.getMeta(USERS_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as StubAccount[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private broadcastInbox(email: string): void {
    postLocalBroadcast(friendsInboxChannel(email));
  }

  async searchUsers(query: string): Promise<FriendUser[]> {
    const session = requireSession();
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const accounts = await this.readAccounts();
    return accounts
      .filter(
        (u) =>
          u.userId !== session.userId &&
          (u.email.toLowerCase().includes(q) ||
            (u.username ?? "").toLowerCase().includes(q)),
      )
      .slice(0, 10)
      .map((u) => ({
        id: u.userId,
        email: u.email,
        username: u.username || u.email.split("@")[0],
      }));
  }

  async listFriendships(): Promise<Friendship[]> {
    const session = requireSession();
    const rows = await this.readFriendships();
    return rows.filter(
      (f) => f.requesterId === session.userId || f.addresseeId === session.userId,
    );
  }

  async sendRequest(user: FriendUser): Promise<Friendship> {
    const session = requireSession();
    if (user.id === session.userId) throw new FriendsError("self");
    const rows = await this.readFriendships();
    const pairKey = pairKeyFor(session.userId, user.id);
    if (rows.some((f) => f.pairKey === pairKey)) throw new FriendsError("already");
    const now = nowISO();
    const row: Friendship = {
      id: newId("fr"),
      pairKey,
      requesterId: session.userId,
      requesterEmail: session.email.toLowerCase(),
      requesterName: session.username,
      addresseeId: user.id,
      addresseeEmail: user.email.toLowerCase(),
      addresseeName: user.username || user.email.split("@")[0],
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };
    rows.push(row);
    await this.writeFriendships(rows);
    this.broadcastInbox(row.addresseeEmail);
    return row;
  }

  async acceptRequest(id: string): Promise<void> {
    const session = requireSession();
    const rows = await this.readFriendships();
    const idx = rows.findIndex(
      (f) => f.id === id && f.addresseeId === session.userId && f.status === "pending",
    );
    if (idx < 0) throw new FriendsError("not_found");
    rows[idx] = { ...rows[idx], status: "accepted", updatedAt: nowISO() };
    await this.writeFriendships(rows);
    this.broadcastInbox(rows[idx].requesterEmail);
    this.broadcastInbox(rows[idx].addresseeEmail);
  }

  async declineRequest(id: string): Promise<void> {
    const session = requireSession();
    const rows = await this.readFriendships();
    const target = rows.find(
      (f) => f.id === id && (f.requesterId === session.userId || f.addresseeId === session.userId),
    );
    if (!target) return;
    await this.writeFriendships(rows.filter((f) => f.id !== id));
    this.broadcastInbox(target.requesterEmail);
    this.broadcastInbox(target.addresseeEmail);
  }

  async removeFriendship(id: string): Promise<void> {
    return this.declineRequest(id);
  }

  async listMessages(): Promise<FriendMessage[]> {
    const session = requireSession();
    const rows = await this.readMessages();
    return rows
      .filter((m) => m.senderId === session.userId || m.recipientId === session.userId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async sendMessage(friend: FriendUser, content: string): Promise<FriendMessage> {
    const session = requireSession();
    const text = content.trim();
    if (!text) throw new FriendsError("unknown");
    const pairKey = pairKeyFor(session.userId, friend.id);
    const friendships = await this.readFriendships();
    const link = friendships.find((f) => f.pairKey === pairKey && f.status === "accepted");
    if (!link) throw new FriendsError("forbidden");
    const message: FriendMessage = {
      id: newId("msg"),
      pairKey,
      senderId: session.userId,
      senderEmail: session.email.toLowerCase(),
      senderName: session.username,
      recipientId: friend.id,
      recipientEmail: friend.email.toLowerCase(),
      content: text,
      createdAt: nowISO(),
      readAt: null,
    };
    const rows = await this.readMessages();
    rows.push(message);
    await this.writeMessages(rows);
    postLocalBroadcast(friendsChatChannel(pairKey));
    this.broadcastInbox(message.recipientEmail);
    return message;
  }

  async markRead(friendId: string): Promise<void> {
    const session = requireSession();
    const rows = await this.readMessages();
    const now = nowISO();
    let changed = false;
    const next = rows.map((m) => {
      if (m.recipientId === session.userId && m.senderId === friendId && !m.readAt) {
        changed = true;
        return { ...m, readAt: now };
      }
      return m;
    });
    if (!changed) return;
    await this.writeMessages(next);
    postLocalBroadcast(friendsChatChannel(pairKeyFor(session.userId, friendId)));
  }

  async subscribeInbox(email: string, onChange: () => void): Promise<() => void> {
    return localChannelSubscription(friendsInboxChannel(email), onChange);
  }

  async subscribeChat(pairKey: string, onChange: () => void): Promise<() => void> {
    return localChannelSubscription(friendsChatChannel(pairKey), onChange);
  }

  async notifyInbox(email: string): Promise<void> {
    this.broadcastInbox(email);
  }

  async notifyChat(pairKey: string): Promise<void> {
    postLocalBroadcast(friendsChatChannel(pairKey));
  }
}
