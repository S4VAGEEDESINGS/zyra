import type { StoredItem } from "../types";
import { repo } from "../lib/repo";
import { newId } from "../lib/ids";
import { AuthError, type Session, type SyncProvider } from "./types";

interface StubUser {
  userId: string;
  email: string;
  username: string;
  password: string;
}

const USERS_KEY = "stub:users";
const SESSION_KEY = "stub:session";

function remoteKey(userId: string): string {
  return `stub:remote:${userId}`;
}

async function readUsers(): Promise<StubUser[]> {
  const raw = await repo.getMeta(USERS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as StubUser[];
  } catch {
    return [];
  }
}

async function writeUsers(users: StubUser[]): Promise<void> {
  await repo.setMeta(USERS_KEY, JSON.stringify(users));
}

async function readRemote(userId: string): Promise<StoredItem[]> {
  const raw = await repo.getMeta(remoteKey(userId));
  if (!raw) return [];
  try {
    return JSON.parse(raw) as StoredItem[];
  } catch {
    return [];
  }
}

async function writeRemote(userId: string, items: StoredItem[]): Promise<void> {
  await repo.setMeta(remoteKey(userId), JSON.stringify(items));
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validate(email: string, password: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email))) {
    throw new AuthError("invalid_email");
  }
  if (password.length < 6) {
    throw new AuthError("weak_password");
  }
}

export class LocalStubProvider implements SyncProvider {
  kind = "local" as const;
  configured = true;

  async signUp(email: string, password: string, username: string): Promise<Session> {
    validate(email, password);
    const users = await readUsers();
    const normalized = normalizeEmail(email);
    if (users.some((u) => u.email === normalized)) {
      throw new AuthError("email_in_use");
    }
    const user: StubUser = {
      userId: newId("user"),
      email: normalized,
      username: username.trim() || normalized.split("@")[0],
      password,
    };
    users.push(user);
    await writeUsers(users);
    const session: Session = {
      userId: user.userId,
      email: user.email,
      username: user.username,
      provider: "local",
    };
    await repo.setMeta(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  async signIn(email: string, password: string): Promise<Session> {
    const users = await readUsers();
    const normalized = normalizeEmail(email);
    const user = users.find((u) => u.email === normalized && u.password === password);
    if (!user) throw new AuthError("invalid_credentials");
    const session: Session = {
      userId: user.userId,
      email: user.email,
      username: user.username,
      provider: "local",
    };
    await repo.setMeta(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  async signOut(): Promise<void> {
    await repo.setMeta(SESSION_KEY, "");
  }

  async restoreSession(): Promise<Session | null> {
    const raw = await repo.getMeta(SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Session;
      if (!parsed?.userId) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  async pull(since: number): Promise<StoredItem[]> {
    const session = await this.restoreSession();
    if (!session) throw new AuthError("invalid_credentials");
    const items = await readRemote(session.userId);
    return items.filter((i) => i.updatedAt > since);
  }

  async push(items: StoredItem[]): Promise<void> {
    const session = await this.restoreSession();
    if (!session) throw new AuthError("invalid_credentials");
    const remote = await readRemote(session.userId);
    const map = new Map<string, StoredItem>();
    for (const r of remote) map.set(`${r.collection}\u0000${r.id}`, r);
    for (const item of items) {
      const key = `${item.collection}\u0000${item.id}`;
      const existing = map.get(key);
      if (!existing || item.updatedAt >= existing.updatedAt) {
        map.set(key, item);
      }
    }
    await writeRemote(session.userId, [...map.values()]);
  }
}
