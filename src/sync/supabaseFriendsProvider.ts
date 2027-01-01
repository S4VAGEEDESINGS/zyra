import type {
  FriendMessage,
  FriendUser,
  Friendship,
  FriendsProvider,
} from "./friends";
import { FriendsError, friendsChatChannel, friendsInboxChannel, pairKeyFor } from "./friends";
import { newId } from "../lib/ids";
import { secureAuthStorage } from "./secureAuthStorage";

interface SupaUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

interface SupaError {
  message: string;
  code?: string;
}

interface SBChannel {
  on: (type: string, filter: { event: string }, cb: () => void) => SBChannel;
  subscribe: (cb?: (status: string) => void) => SBChannel;
  send?: (args: {
    type: "broadcast";
    event: string;
    payload: Record<string, unknown>;
  }) => Promise<unknown> | unknown;
}

interface SBResult<T> {
  data: T | null;
  error: SupaError | null;
}

interface SBQuery<T> extends Promise<SBResult<T>> {
  eq: (column: string, value: unknown) => SBQuery<T>;
}

interface SBClient {
  auth: {
    getSession: () => Promise<{ data: { session: { user: SupaUser } | null } }>;
  };
  from: (table: string) => {
    select: <T = unknown[]>(columns?: string) => SBQuery<T>;
    insert: (row: Record<string, unknown>) => Promise<SBResult<null>>;
    update: (values: Record<string, unknown>) => SBQuery<null>;
    delete: () => SBQuery<null>;
  };
  rpc: <T = unknown[]>(fn: string, args: Record<string, unknown>) => Promise<SBResult<T>>;
  channel: (name: string, opts?: unknown) => SBChannel;
  removeChannel: (channel: SBChannel) => Promise<unknown>;
}

interface FriendshipRow {
  id: string;
  pair_key: string;
  requester_id: string;
  requester_email: string;
  requester_name: string | null;
  addressee_id: string;
  addressee_email: string;
  addressee_name: string | null;
  status: string;
  created_at: number;
  updated_at: number;
}

interface MessageRow {
  id: string;
  pair_key: string;
  sender_id: string;
  sender_email: string;
  sender_name: string | null;
  recipient_id: string;
  recipient_email: string;
  content: string;
  created_at: number;
  read_at: number | null;
}

function toIso(value: number | string | null | undefined): string {
  if (typeof value === "number") return new Date(value).toISOString();
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? new Date(n).toISOString() : value;
  }
  return new Date().toISOString();
}

function mapFriendship(row: FriendshipRow): Friendship {
  return {
    id: row.id,
    pairKey: row.pair_key,
    requesterId: row.requester_id,
    requesterEmail: row.requester_email,
    requesterName: row.requester_name ?? "",
    addresseeId: row.addressee_id,
    addresseeEmail: row.addressee_email,
    addresseeName: row.addressee_name ?? "",
    status: row.status === "accepted" ? "accepted" : "pending",
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapMessage(row: MessageRow): FriendMessage {
  return {
    id: row.id,
    pairKey: row.pair_key,
    senderId: row.sender_id,
    senderEmail: row.sender_email,
    senderName: row.sender_name ?? "",
    recipientId: row.recipient_id,
    recipientEmail: row.recipient_email,
    content: row.content,
    createdAt: toIso(row.created_at),
    readAt: row.read_at === null || row.read_at === undefined ? null : toIso(row.read_at),
  };
}

function mapError(error: SupaError): FriendsError {
  const msg = error.message.toLowerCase();
  if (error.code === "23505" || msg.includes("duplicate")) return new FriendsError("already", error.message);
  if (msg.includes("row-level security") || msg.includes("permission") || msg.includes("policy")) {
    return new FriendsError("forbidden", error.message);
  }
  return new FriendsError("unknown", error.message);
}

export class SupabaseFriendsProvider implements FriendsProvider {
  kind = "supabase" as const;
  private clientPromise: Promise<SBClient> | null = null;

  constructor(
    private readonly url: string,
    private readonly anonKey: string,
  ) {}

  private async client(): Promise<SBClient> {
    if (!this.clientPromise) {
      this.clientPromise = import("@supabase/supabase-js").then(({ createClient }) =>
        createClient(this.url, this.anonKey, {
          auth: {
            storage: secureAuthStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
          },
        }) as unknown as SBClient,
      );
    }
    return this.clientPromise;
  }

  private async currentUser(): Promise<{ id: string; email: string; name: string }> {
    const client = await this.client();
    const { data } = await client.auth.getSession();
    const user = data.session?.user;
    if (!user) throw new FriendsError("no_session");
    const email = (user.email ?? "").toLowerCase();
    const metaName = user.user_metadata?.username;
    const name =
      typeof metaName === "string" && metaName.trim()
        ? metaName.trim()
        : email.split("@")[0] || "User";
    return { id: user.id, email, name };
  }

  async searchUsers(query: string): Promise<FriendUser[]> {
    const q = query.trim();
    if (q.length < 2) return [];
    const me = await this.currentUser();
    const client = await this.client();
    const { data, error } = await client.rpc<FriendUser[]>("search_profiles", { p_query: q });
    if (error) throw mapError(error);
    return (data ?? [])
      .filter((u) => u.id !== me.id)
      .map((u) => ({
        id: u.id,
        email: u.email,
        username: u.username || u.email.split("@")[0],
      }));
  }

  async listFriendships(): Promise<Friendship[]> {
    const client = await this.client();
    const { data, error } = await client.from("friendships").select<FriendshipRow[]>("*");
    if (error) throw mapError(error);
    return (data ?? []).map(mapFriendship);
  }

  async sendRequest(user: FriendUser): Promise<Friendship> {
    const me = await this.currentUser();
    if (user.id === me.id) throw new FriendsError("self");
    const client = await this.client();
    const now = Date.now();
    const row = {
      id: newId("fr"),
      pair_key: pairKeyFor(me.id, user.id),
      requester_id: me.id,
      requester_email: me.email,
      requester_name: me.name,
      addressee_id: user.id,
      addressee_email: user.email.toLowerCase(),
      addressee_name: user.username || user.email.split("@")[0],
      status: "pending",
      created_at: now,
      updated_at: now,
    };
    const { error } = await client.from("friendships").insert(row);
    if (error) throw mapError(error);
    const friendship: Friendship = {
      id: row.id,
      pairKey: row.pair_key,
      requesterId: row.requester_id,
      requesterEmail: row.requester_email,
      requesterName: row.requester_name,
      addresseeId: row.addressee_id,
      addresseeEmail: row.addressee_email,
      addresseeName: row.addressee_name,
      status: "pending",
      createdAt: toIso(now),
      updatedAt: toIso(now),
    };
    try {
      await this.notifyInbox(user.email);
    } catch {
      /* polling fallback will catch up */
    }
    return friendship;
  }

  private async findRow(id: string): Promise<FriendshipRow | null> {
    const client = await this.client();
    const { data, error } = await client
      .from("friendships")
      .select<FriendshipRow[]>("*")
      .eq("id", id);
    if (error) throw mapError(error);
    return data?.[0] ?? null;
  }

  async acceptRequest(id: string): Promise<void> {
    const client = await this.client();
    const row = await this.findRow(id);
    if (!row) throw new FriendsError("not_found");
    const { error } = await client
      .from("friendships")
      .update({ status: "accepted", updated_at: Date.now() })
      .eq("id", id);
    if (error) throw mapError(error);
    try {
      await this.notifyInbox(row.requester_email);
      await this.notifyInbox(row.addressee_email);
    } catch {
      /* ignore */
    }
  }

  async declineRequest(id: string): Promise<void> {
    const client = await this.client();
    const row = await this.findRow(id);
    if (!row) return;
    const { error } = await client.from("friendships").delete().eq("id", id);
    if (error) throw mapError(error);
    try {
      await this.notifyInbox(row.requester_email);
      await this.notifyInbox(row.addressee_email);
    } catch {
      /* ignore */
    }
  }

  async removeFriendship(id: string): Promise<void> {
    return this.declineRequest(id);
  }

  async listMessages(): Promise<FriendMessage[]> {
    const client = await this.client();
    const { data, error } = await client.from("messages").select<MessageRow[]>("*");
    if (error) throw mapError(error);
    return (data ?? [])
      .map(mapMessage)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async sendMessage(friend: FriendUser, content: string): Promise<FriendMessage> {
    const me = await this.currentUser();
    const text = content.trim();
    if (!text) throw new FriendsError("unknown");
    const client = await this.client();
    const pairKey = pairKeyFor(me.id, friend.id);
    const now = Date.now();
    const row = {
      id: newId("msg"),
      pair_key: pairKey,
      sender_id: me.id,
      sender_email: me.email,
      sender_name: me.name,
      recipient_id: friend.id,
      recipient_email: friend.email.toLowerCase(),
      content: text,
      created_at: now,
      read_at: null,
    };
    const { error } = await client.from("messages").insert(row);
    if (error) throw mapError(error);
    const message: FriendMessage = {
      id: row.id,
      pairKey,
      senderId: row.sender_id,
      senderEmail: row.sender_email,
      senderName: row.sender_name,
      recipientId: row.recipient_id,
      recipientEmail: row.recipient_email,
      content: text,
      createdAt: toIso(now),
      readAt: null,
    };
    try {
      await this.notifyChat(pairKey);
      await this.notifyInbox(friend.email);
    } catch {
      /* polling fallback will catch up */
    }
    return message;
  }

  async markRead(friendId: string): Promise<void> {
    const me = await this.currentUser();
    const client = await this.client();
    const { error } = await client
      .from("messages")
      .update({ read_at: Date.now() })
      .eq("recipient_id", me.id)
      .eq("sender_id", friendId);
    if (error) throw mapError(error);
    try {
      await this.notifyChat(pairKeyFor(me.id, friendId));
    } catch {
      /* ignore */
    }
  }

  private async sendBroadcast(channelName: string, event: string): Promise<void> {
    const client = await this.client();
    const channel = client.channel(channelName, {
      config: { broadcast: { self: false } },
    });
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      try {
        channel.subscribe((status) => {
          if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            finish();
          }
        });
      } catch {
        finish();
      }
      setTimeout(finish, 2500);
    });
    try {
      if (typeof channel.send === "function") {
        await channel.send({ type: "broadcast", event, payload: {} });
      }
    } catch {
      /* ignore */
    }
    setTimeout(() => {
      try {
        void client.removeChannel(channel);
      } catch {
        /* ignore */
      }
    }, 1500);
  }

  async notifyInbox(email: string): Promise<void> {
    await this.sendBroadcast(friendsInboxChannel(email), "changed");
  }

  async notifyChat(pairKey: string): Promise<void> {
    await this.sendBroadcast(friendsChatChannel(pairKey), "message");
  }

  async subscribeInbox(email: string, onChange: () => void): Promise<() => void> {
    const client = await this.client();
    const channel = client.channel(friendsInboxChannel(email), {
      config: { broadcast: { self: false } },
    });
    channel.on("broadcast", { event: "changed" }, () => onChange());
    channel.subscribe();
    return () => {
      try {
        void client.removeChannel(channel);
      } catch {
        /* ignore */
      }
    };
  }

  async subscribeChat(pairKey: string, onChange: () => void): Promise<() => void> {
    const client = await this.client();
    const channel = client.channel(friendsChatChannel(pairKey), {
      config: { broadcast: { self: false } },
    });
    channel.on("broadcast", { event: "message" }, () => onChange());
    channel.subscribe();
    return () => {
      try {
        void client.removeChannel(channel);
      } catch {
        /* ignore */
      }
    };
  }
}
