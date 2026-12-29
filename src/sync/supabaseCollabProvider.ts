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

interface CollabClient {
  auth: {
    getSession: () => Promise<{ data: { session: { user: SupaUser } | null } }>;
  };
  from: (table: string) => {
    select: (columns: string) => Promise<{ data: SharedRow[] | null; error: SupaError | null }>;
    upsert: (
      rows: unknown[],
      opts?: { onConflict?: string },
    ) => Promise<{ error: SupaError | null }>;
    delete: () => {
      eq: (column: string, value: string) => Promise<{ error: SupaError | null }>;
    };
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
    const { data, error } = await client.from("shared_projects").select("*");
    if (error) throw mapError(error.message);
    return (data ?? []).map((row) => row.doc);
  }

  async saveDoc(doc: SharedProjectDoc): Promise<void> {
    const client = await this.client();
    const { data } = await client.auth.getSession();
    if (!data.session?.user) throw new CollabError("no_session");
    const { error } = await client.from("shared_projects").upsert(
      [
        {
          id: doc.id,
          owner_id: doc.ownerId,
          doc,
          updated_at: Date.parse(doc.updatedAt) || Date.now(),
        },
      ],
      { onConflict: "id" },
    );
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
