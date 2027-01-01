import type { StoredItem } from "../types";
import { AuthError, type Session, type SyncProvider } from "./types";
import { secureAuthStorage } from "./secureAuthStorage";

// Real cloud provider. Activated automatically when VITE_SUPABASE_URL and
// VITE_SUPABASE_ANON_KEY are present in the environment at build time.
// Supabase free tier + the SQL in supabase/schema.sql is all that's needed.
// Table: items (user_id uuid, collection text, id text, data jsonb,
//               updated_at bigint, deleted_at bigint null, PK(user_id, collection, id))

type SupabaseClient = {
  auth: {
    signUp: (credentials: {
      email: string;
      password: string;
      options?: { data?: Record<string, unknown> };
    }) => Promise<{ data: { user: SupaUser | null }; error: { message: string } | null }>;
    signInWithPassword: (credentials: {
      email: string;
      password: string;
    }) => Promise<{ data: { user: SupaUser | null }; error: { message: string } | null }>;
    signOut: () => Promise<{ error: { message: string } | null }>;
    getSession: () => Promise<{
      data: { session: { user: SupaUser } | null };
      error: { message: string } | null;
    }>;
  };
  from: (table: string) => SupaQuery;
};

interface SupaUser {
  id: string;
  email?: string;
  user_metadata?: { username?: string };
}

interface SupaQuery {
  select: (columns: string) => SupaQuery;
  upsert: (rows: unknown[], opts?: { onConflict?: string }) => Promise<{
    error: { message: string } | null;
  }>;
  gt: (column: string, value: number) => SupaQuery;
  order: (column: string, opts?: { ascending?: boolean }) => SupaQuery;
  limit: (count: number) => Promise<{
    data: ItemRow[] | null;
    error: { message: string } | null;
  }>;
}

interface ItemRow {
  collection: string;
  id: string;
  data: unknown;
  updated_at: number;
  deleted_at: number | null;
}

function toSession(user: SupaUser): Session {
  const email = user.email ?? "";
  return {
    userId: user.id,
    email,
    username: user.user_metadata?.username || email.split("@")[0] || "Player",
    provider: "supabase",
  };
}

function mapAuthError(message: string): AuthError {
  const msg = message.toLowerCase();
  if (msg.includes("already registered") || msg.includes("already exists")) {
    return new AuthError("email_in_use", message);
  }
  if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
    return new AuthError("invalid_credentials", message);
  }
  if (msg.includes("password")) return new AuthError("weak_password", message);
  if (msg.includes("email")) return new AuthError("invalid_email", message);
  if (msg.includes("fetch") || msg.includes("network")) {
    return new AuthError("network", message);
  }
  return new AuthError("unknown", message);
}

export class SupabaseProvider implements SyncProvider {
  kind = "supabase" as const;
  configured = true;
  private clientPromise: Promise<SupabaseClient> | null = null;

  constructor(
    private readonly url: string,
    private readonly anonKey: string,
  ) {}

  private async client(): Promise<SupabaseClient> {
    if (!this.clientPromise) {
      this.clientPromise = import("@supabase/supabase-js").then(({ createClient }) =>
        createClient(this.url, this.anonKey, {
          auth: {
            storage: secureAuthStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
          },
        }) as unknown as SupabaseClient,
      );
    }
    return this.clientPromise;
  }

  async signUp(email: string, password: string, username: string): Promise<Session> {
    const client = await this.client();
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { username } },
    });
    if (error) throw mapAuthError(error.message);
    if (!data.user) throw new AuthError("unknown", "No user returned");
    return toSession(data.user);
  }

  async signIn(email: string, password: string): Promise<Session> {
    const client = await this.client();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw mapAuthError(error.message);
    if (!data.user) throw new AuthError("invalid_credentials");
    return toSession(data.user);
  }

  async signOut(): Promise<void> {
    const client = await this.client();
    await client.auth.signOut();
  }

  async restoreSession(): Promise<Session | null> {
    try {
      const client = await this.client();
      const { data } = await client.auth.getSession();
      if (!data.session?.user) return null;
      return toSession(data.session.user);
    } catch {
      return null;
    }
  }

  async pull(since: number): Promise<StoredItem[]> {
    const client = await this.client();
    const { data, error } = await client
      .from("items")
      .select("collection,id,data,updated_at,deleted_at")
      .gt("updated_at", since)
      .order("updated_at", { ascending: true })
      .limit(50000);
    if (error) throw mapAuthError(error.message);
    return (data ?? []).map((row) => ({
      collection: row.collection,
      id: row.id,
      data: row.data,
      updatedAt: Number(row.updated_at),
      deletedAt: row.deleted_at === null ? null : Number(row.deleted_at),
    }));
  }

  async push(items: StoredItem[]): Promise<void> {
    const client = await this.client();
    const { data } = await client.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) throw new AuthError("invalid_credentials");
    if (items.length === 0) return;
    const rows = items.map((i) => ({
      user_id: userId,
      collection: i.collection,
      id: i.id,
      data: i.data,
      updated_at: i.updatedAt,
      deleted_at: i.deletedAt,
    }));
    const { error } = await client
      .from("items")
      .upsert(rows, { onConflict: "user_id,collection,id" });
    if (error) throw mapAuthError(error.message);
  }
}
