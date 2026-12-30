import { create } from "zustand";
import type { FriendMessage, FriendUser, Friendship } from "../sync/friends";
import { pairKeyFor } from "../sync/friends";
import { getFriendsProvider } from "../sync/friendsEngine";
import { getActiveSession } from "../sync/syncEngine";
import { repo } from "../lib/repo";
import { translate } from "../lib/i18n";
import { playChime } from "../lib/notify";
import { useSettingsStore } from "./settingsStore";
import { pushNotification } from "./notificationStore";

interface FriendsState {
  friendships: Friendship[];
  messages: FriendMessage[];
  loaded: boolean;
  loading: boolean;
  load: () => Promise<void>;
  searchUsers: (query: string) => Promise<FriendUser[]>;
  sendRequest: (user: FriendUser) => Promise<void>;
  acceptRequest: (id: string) => Promise<void>;
  declineRequest: (id: string) => Promise<void>;
  removeFriendship: (id: string) => Promise<void>;
  sendMessage: (friend: FriendUser, content: string) => Promise<FriendMessage>;
  markRead: (friendId: string) => Promise<void>;
  stop: () => void;
}

const chatSubs = new Map<string, () => void>();
let inboxUnsub: (() => void) | null = null;
let inboxEmail: string | null = null;

function cleanupSubs(): void {
  for (const cleanup of chatSubs.values()) {
    try {
      cleanup();
    } catch {
      /* ignore */
    }
  }
  chatSubs.clear();
  if (inboxUnsub) {
    try {
      inboxUnsub();
    } catch {
      /* ignore */
    }
  }
  inboxUnsub = null;
  inboxEmail = null;
}

function parseSeen(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

async function notifyActivity(friendships: Friendship[], messages: FriendMessage[]): Promise<void> {
  const session = getActiveSession();
  if (!session) return;
  const me = session.userId;
  const lang = useSettingsStore.getState().settings.language;

  const seenRequests = parseSeen(await repo.getMeta("notif:seenFriendRequests"));
  const seenMessages = parseSeen(await repo.getMeta("notif:seenMessages"));

  const newRequests = friendships.filter(
    (f) => f.status === "pending" && f.addresseeId === me && !seenRequests.has(f.id),
  );
  const newMessages = messages.filter(
    (m) => m.recipientId === me && m.senderId !== me && !m.readAt && !seenMessages.has(m.id),
  );

  let changed = false;
  for (const f of newRequests) {
    await pushNotification({
      kind: "friend",
      title: translate(lang, "friends.notifRequestTitle"),
      body: translate(lang, "friends.notifRequestBody", {
        name: f.requesterName || f.requesterEmail,
      }),
      refId: f.id,
    });
    seenRequests.add(f.id);
    changed = true;
  }
  for (const m of newMessages) {
    await pushNotification({
      kind: "message",
      title: translate(lang, "friends.notifMessageTitle", {
        name: m.senderName || m.senderEmail,
      }),
      body: m.content.slice(0, 160),
      refId: m.id,
    });
    seenMessages.add(m.id);
    changed = true;
  }
  if (changed) {
    await repo.setMeta(
      "notif:seenFriendRequests",
      JSON.stringify([...seenRequests].slice(-300)),
    );
    await repo.setMeta("notif:seenMessages", JSON.stringify([...seenMessages].slice(-300)));
    if (useSettingsStore.getState().settings.soundsEnabled) void playChime("reminder");
  }
}

async function syncSubscriptions(friendships: Friendship[]): Promise<void> {
  const session = getActiveSession();
  if (!session) {
    cleanupSubs();
    return;
  }
  const email = session.email.toLowerCase();
  if (inboxEmail !== email || !inboxUnsub) {
    if (inboxUnsub) {
      try {
        inboxUnsub();
      } catch {
        /* ignore */
      }
    }
    inboxUnsub = null;
    try {
      inboxUnsub = await getFriendsProvider().subscribeInbox(email, () => {
        void refreshFriends();
      });
      inboxEmail = email;
    } catch {
      inboxEmail = null;
    }
  }

  const wanted = new Set(
    friendships.filter((f) => f.status === "accepted").map((f) => f.pairKey),
  );
  for (const [pairKey, cleanup] of [...chatSubs.entries()]) {
    if (!wanted.has(pairKey)) {
      try {
        cleanup();
      } catch {
        /* ignore */
      }
      chatSubs.delete(pairKey);
    }
  }
  for (const pairKey of wanted) {
    if (chatSubs.has(pairKey)) continue;
    try {
      const cleanup = await getFriendsProvider().subscribeChat(pairKey, () => {
        void refreshMessages();
      });
      chatSubs.set(pairKey, cleanup);
    } catch {
      /* polling fallback will catch up */
    }
  }
}

async function refreshFriends(): Promise<void> {
  if (!getActiveSession()) return;
  try {
    const provider = getFriendsProvider();
    const friendships = await provider.listFriendships();
    const messages = await provider.listMessages();
    useFriendsStore.setState({ friendships, messages, loaded: true });
    await syncSubscriptions(friendships);
    await notifyActivity(friendships, messages);
  } catch (err) {
    console.warn("Friends refresh failed", err);
  }
}

async function refreshMessages(): Promise<void> {
  if (!getActiveSession()) return;
  try {
    const provider = getFriendsProvider();
    const messages = await provider.listMessages();
    useFriendsStore.setState({ messages });
    await notifyActivity(useFriendsStore.getState().friendships, messages);
  } catch (err) {
    console.warn("Messages refresh failed", err);
  }
}

export const useFriendsStore = create<FriendsState>((set) => ({
  friendships: [],
  messages: [],
  loaded: false,
  loading: false,

  async load() {
    set({ loading: true });
    try {
      if (!getActiveSession()) {
        cleanupSubs();
        set({ friendships: [], messages: [], loaded: true, loading: false });
        return;
      }
      const provider = getFriendsProvider();
      const friendships = await provider.listFriendships();
      const messages = await provider.listMessages();
      set({ friendships, messages, loaded: true, loading: false });
      await syncSubscriptions(friendships);
      await notifyActivity(friendships, messages);
    } catch (err) {
      console.warn("Friends load failed", err);
      set({ loading: false, loaded: true });
    }
  },

  async searchUsers(query) {
    try {
      return await getFriendsProvider().searchUsers(query);
    } catch (err) {
      console.warn("Friend search failed", err);
      return [];
    }
  },

  async sendRequest(user) {
    await getFriendsProvider().sendRequest(user);
    await refreshFriends();
  },

  async acceptRequest(id) {
    await getFriendsProvider().acceptRequest(id);
    await refreshFriends();
  },

  async declineRequest(id) {
    await getFriendsProvider().declineRequest(id);
    await refreshFriends();
  },

  async removeFriendship(id) {
    await getFriendsProvider().removeFriendship(id);
    await refreshFriends();
  },

  async sendMessage(friend, content) {
    const message = await getFriendsProvider().sendMessage(friend, content);
    set((state) => ({
      messages: state.messages.some((m) => m.id === message.id)
        ? state.messages
        : [...state.messages, message],
    }));
    return message;
  },

  async markRead(friendId) {
    const session = getActiveSession();
    if (!session) return;
    const me = session.userId;
    const pairKey = pairKeyFor(me, friendId);
    const now = new Date().toISOString();
    set((state) => ({
      messages: state.messages.map((m) =>
        m.pairKey === pairKey && m.recipientId === me && m.senderId === friendId && !m.readAt
          ? { ...m, readAt: now }
          : m,
      ),
    }));
    try {
      await getFriendsProvider().markRead(friendId);
    } catch (err) {
      console.warn("Mark read failed", err);
    }
  },

  stop() {
    cleanupSubs();
  },
}));

export function friendCounts(
  friendships: Friendship[],
  messages: FriendMessage[],
  userId: string | undefined,
): { pendingIncoming: number; unreadMessages: number; accepted: number } {
  if (!userId) return { pendingIncoming: 0, unreadMessages: 0, accepted: 0 };
  let pendingIncoming = 0;
  let accepted = 0;
  for (const f of friendships) {
    if (f.status === "pending" && f.addresseeId === userId) pendingIncoming += 1;
    if (f.status === "accepted") accepted += 1;
  }
  let unreadMessages = 0;
  for (const m of messages) {
    if (m.recipientId === userId && m.senderId !== userId && !m.readAt) unreadMessages += 1;
  }
  return { pendingIncoming, unreadMessages, accepted };
}
