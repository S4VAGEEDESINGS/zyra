import type { PresencePeer, SharedProjectDoc } from "../types";
import { CollabError, type CollabProvider } from "./collab";
import { secureAuthStorage } from "./secureAuthStorage";

// Real cloud collaboration provider (Supabase free tier).
// See supabase/schema.sql for the `shared_projects` table + RLS policies.
// Row shape: { id text pk, owner_id uuid, doc jsonb, updated_at bigint }

interface SupaUser {
  id: string;
  email?: string;
}

interface SupaError {
  message: string;
}

interface CollabChannel {
  on: (
    type: string,
    filter: { event: string },
    cb: () => void,
  ) => CollabChannel;
  subscribe: (cb?: (status: string) => void) => CollabChannel;
  track: (payload: Record<string, unknown>) => Promise<unknown>;
  presenceState: () => Record<string, unknown[]>;
  send?: (args: {
    type: "broadcast";
    event: string;
    payload: Record<string, unknown>;
  }) => Promise<unknown> | unknown;
}

interface QueryResult<T> {
  data: T | null;
  error: SupaError | null;
}

interface CollabQuery<T> extends Promise<QueryResult<T>> {
  eq: (column: string, value: string) => CollabQuery<T>;
}

interface CollabClient {
  auth: {
    getSession: () => Promise<{ data: { session: { user: SupaUser } | null } }>;
  };
  from: (table: string) => {
    select: <T = SharedRow[]>(columns: string) => CollabQuery<T>;
    insert: (row: Record<string, unknown>) => Promise<{ error: SupaError | null }>;
    update: (values: Record<string, unknown>) => CollabQuery<unknown>;
    delete: () => CollabQuery<unknown>;
  };
  channel: (name: string, opts?: unknown) => CollabChannel;
  removeChannel: (channel: CollabChannel) => Promise<unknown>;
}

interface SharedRow {
  id: string;
  owner_id: string;
  doc: SharedProjectDoc;
  updated_at: number;
}

function mapError(message: string): CollabError {
  const msg = message.toLowerCase();
  if (msg.includes("row-level security") || msg.includes("permission") || msg.includes("policy")) {
    return new CollabError("forbidden", message);
  }
  return new CollabError("unknown", message);
}

export class SupabaseCollabProvider implements CollabProvider {
  kind = "supabase" as const;
  private clientPromise: Promise<CollabClient> | null = null;
  private docChannels = new Map<string, CollabChannel>();
  private inboxChannel: CollabChannel | null = null;

  constructor(
    private readonly url: string,
    private readonly anonKey: string,
  ) {}

  private async client(): Promise<CollabClient> {
    if (!this.clientPromise) {
      this.clientPromise = import("@supabase/supabase-js").then(({ createClient }) =>
        createClient(this.url, this.anonKey, {
          auth: {
            storage: secureAuthStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
          },
        }) as unknown as CollabClient,
      );
    }
    return this.clientPromise;
  }

  async listDocs(): Promise<SharedProjectDoc[]> {
    const client = await this.client();
    const { data, error } = await client
      .from("shared_projects")
      .select<SharedRow[]>("*");
    if (error) throw mapError(error.message);
    return (data ?? []).map((row) => row.doc);
  }

  async fetchDoc(projectId: string): Promise<SharedProjectDoc | null> {
    const client = await this.client();
    const { data, error } = await client
      .from("shared_projects")
      .select<SharedRow[]>("*")
      .eq("id", projectId);
    if (error) throw mapError(error.message);
    return data?.[0]?.doc ?? null;
  }

  private async broadcastDocChanged(projectId: string): Promise<void> {
    const channel = this.docChannels.get(projectId);
    if (!channel || typeof channel.send !== "function") return;
    try {
      await channel.send({ type: "broadcast", event: "doc-changed", payload: {} });
    } catch {
      /* polling fallback will catch up */
    }
  }

  async saveDoc(doc: SharedProjectDoc): Promise<void> {
    const client = await this.client();
    const { data } = await client.auth.getSession();
    if (!data.session?.user) throw new CollabError("no_session");
    const userId = data.session.user.id;
    const now = Date.parse(doc.updatedAt) || Date.now();

    // IMPORTANT: an upsert would need the INSERT policy to pass, which only the
    // owner satisfies. Members/editors must use a plain UPDATE on the row.
    const existing = await client
      .from("shared_projects")
      .select<{ id: string }[]>("id")
      .eq("id", doc.id);
    if (existing.error) throw mapError(existing.error.message);

    if (existing.data && existing.data.length > 0) {
      const { error } = await client
        .from("shared_projects")
        .update({ doc, updated_at: now })
        .eq("id", doc.id);
      if (error) throw mapError(error.message);
      await this.broadcastDocChanged(doc.id);
      return;
    }

    if (doc.ownerId !== userId) throw new CollabError("forbidden");
    const { error } = await client.from("shared_projects").insert({
      id: doc.id,
      owner_id: doc.ownerId,
      doc,
      updated_at: now,
    });
    if (error) throw mapError(error.message);
    await this.broadcastDocChanged(doc.id);
  }

  async deleteDoc(projectId: string): Promise<void> {
    const client = await this.client();
    const { error } = await client.from("shared_projects").delete().eq("id", projectId);
    if (error) throw mapError(error.message);
    await this.broadcastDocChanged(projectId);
  }

  async subscribeDocChanges(projectId: string, onChange: () => void): Promise<() => void> {
    const client = await this.client();
    const previous = this.docChannels.get(projectId);
    if (previous) {
      this.docChannels.delete(projectId);
      try {
        await client.removeChannel(previous);
      } catch {
        /* ignore */
      }
    }
    const channel = client.channel(`zyra-collab:${projectId}`, {
      config: { broadcast: { self: false } },
    });
    channel.on("broadcast", { event: "doc-changed" }, () => onChange());
    channel.subscribe();
    this.docChannels.set(projectId, channel);
    return () => {
      if (this.docChannels.get(projectId) === channel) {
        this.docChannels.delete(projectId);
      }
      try {
        void client.removeChannel(channel);
      } catch {
        /* ignore */
      }
    };
  }

  private async sendBroadcast(
    channelName: string,
    event: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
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
        await channel.send({ type: "broadcast", event, payload });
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

  async notifyInvite(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase();
    await this.sendBroadcast(`zyra-inbox:${encodeURIComponent(normalized)}`, "invite", {});
  }

  async subscribeInvites(email: string, onChange: () => void): Promise<() => void> {
    const client = await this.client();
    const previous = this.inboxChannel;
    if (previous) {
      this.inboxChannel = null;
      try {
        await client.removeChannel(previous);
      } catch {
        /* ignore */
      }
    }
    const channel = client.channel(
      `zyra-inbox:${encodeURIComponent(email.trim().toLowerCase())}`,
      { config: { broadcast: { self: false } } },
    );
    channel.on("broadcast", { event: "invite" }, () => onChange());
    channel.subscribe();
    this.inboxChannel = channel;
    return () => {
      if (this.inboxChannel === channel) this.inboxChannel = null;
      try {
        void client.removeChannel(channel);
      } catch {
        /* ignore */
      }
    };
  }

  async watchPresence(
    projectId: string,
    me: PresencePeer,
    onPeers: (peers: PresencePeer[]) => void,
  ): Promise<() => void> {
    const client = await this.client();
    const channel = client.channel(`zyra-presence:${projectId}`, {
      config: { presence: { key: me.id } },
    });
    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const peers: PresencePeer[] = [];
      for (const key of Object.keys(state)) {
        for (const raw of state[key] ?? []) {
          const entry = raw as Record<string, unknown>;
          const email = typeof entry.email === "string" ? entry.email : "";
          if (!email || email.toLowerCase() === me.email.toLowerCase()) continue;
          peers.push({
            id: key,
            name: typeof entry.name === "string" ? entry.name : email,
            email,
            color: typeof entry.color === "string" ? entry.color : "#34d399",
            lastSeen: new Date().toISOString(),
          });
        }
      }
      onPeers(peers);
    });
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        void channel.track({ name: me.name, email: me.email, color: me.color });
      }
    });
    return () => {
      void client.removeChannel(channel);
    };
  }
}
