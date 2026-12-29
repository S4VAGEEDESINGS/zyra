import type { PresencePeer, SharedProjectDoc } from "../types";
import { CollabError, type CollabProvider } from "./collab";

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

  constructor(
    private readonly url: string,
    private readonly anonKey: string,
  ) {}

  private async client(): Promise<CollabClient> {
    if (!this.clientPromise) {
      this.clientPromise = import("@supabase/supabase-js").then(({ createClient }) =>
        createClient(this.url, this.anonKey) as unknown as CollabClient,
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
  }

  async deleteDoc(projectId: string): Promise<void> {
    const client = await this.client();
    const { error } = await client.from("shared_projects").delete().eq("id", projectId);
    if (error) throw mapError(error.message);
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
