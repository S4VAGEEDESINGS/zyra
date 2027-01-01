import { beforeEach, describe, expect, it } from "vitest";
import { initRepository, repo } from "../lib/repo";
import { useAuthStore } from "../stores/authStore";
import { getProvider, setActiveSession, syncNow } from "./syncEngine";
import type { StoredItem } from "../types";

const task = (id: string, title: string) => ({
  id,
  title,
  description: "",
  projectId: null,
  priority: "medium",
  status: "todo",
  dueDate: null,
  tags: [],
  subtasks: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  completedAt: null,
});

beforeEach(async () => {
  setActiveSession(null);
  await repo.init();
  await repo.resetAll();
  useAuthStore.setState({
    session: null,
    ready: false,
    loading: false,
    error: null,
  });
});

describe("repository + outbox", () => {
  it("stores, updates and soft deletes items", async () => {
    await repo.put("tasks", "t1", task("t1", "First"));
    expect((await repo.getCollection<{ title: string }>("tasks")).map((t) => t.title)).toEqual([
      "First",
    ]);

    await repo.put("tasks", "t1", task("t1", "Updated"));
    expect((await repo.getCollection<{ title: string }>("tasks"))[0].title).toBe("Updated");

    await repo.softDelete("tasks", "t1");
    expect(await repo.getCollection("tasks")).toHaveLength(0);
    const raw = await repo.getAllRaw();
    expect(raw.find((r) => r.id === "t1")?.deletedAt).not.toBeNull();
    expect((await repo.getOutbox()).some((o) => o.itemId === "t1")).toBe(true);
  });

  it("keeps newer outbox entries when clearing older ones", async () => {
    await repo.put("tasks", "t1", task("t1", "A"), { updatedAt: 100 });
    await repo.put("tasks", "t1", task("t1", "B"), { updatedAt: 200 });
    await repo.clearOutbox([{ collection: "tasks", itemId: "t1", updatedAt: 100 }]);
    const outbox = await repo.getOutbox();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].updatedAt).toBe(200);
  });
});

describe("last-write-wins remote merge", () => {
  it("applies only newer remote rows and respects tombstones", async () => {
    await repo.put("tasks", "t1", task("t1", "Local newer"), { updatedAt: 2000, outbox: false });

    const staleRemote: StoredItem = {
      collection: "tasks",
      id: "t1",
      data: task("t1", "Remote older"),
      updatedAt: 1000,
      deletedAt: null,
    };
    let changed = await repo.applyRemote([staleRemote]);
    expect(changed).toBe(false);
    expect((await repo.getCollection<{ title: string }>("tasks"))[0].title).toBe("Local newer");

    const newerRemote: StoredItem = {
      collection: "tasks",
      id: "t1",
      data: task("t1", "Remote newer"),
      updatedAt: 3000,
      deletedAt: null,
    };
    changed = await repo.applyRemote([newerRemote]);
    expect(changed).toBe(true);
    expect((await repo.getCollection<{ title: string }>("tasks"))[0].title).toBe("Remote newer");

    const tombstone: StoredItem = {
      collection: "tasks",
      id: "t1",
      data: task("t1", "Remote newer"),
      updatedAt: 4000,
      deletedAt: 4000,
    };
    await repo.applyRemote([tombstone]);
    expect(await repo.getCollection("tasks")).toHaveLength(0);
  });
});

describe("accounts + offline-first sync", () => {
  it("uploads local data on sign up and restores it after local wipe on sign in", async () => {
    await initRepository();
    await repo.put("tasks", "t1", task("t1", "Persist me"));
    await repo.put("notes", "n1", { id: "n1", title: "Hello", content: "<p>Hi</p>" });

    const auth = useAuthStore.getState();
    const created = await auth.signUp("user@example.com", "secret123", "Alex");
    expect(created).toBe(true);
    expect(useAuthStore.getState().session?.username).toBe("Alex");

    // Everything pending was pushed to the (simulated) cloud.
    const remoteAfterSignup = await getProvider().pull(0);
    expect(remoteAfterSignup.map((r) => r.id)).toEqual(expect.arrayContaining(["t1", "n1"]));
    expect(await repo.getOutbox()).toHaveLength(0);

    // Simulate "reinstall": local items + outbox are wiped, account/cloud remain.
    await repo.clearItems();
    expect(await repo.getCollection("tasks")).toHaveLength(0);
    setActiveSession(null);
    useAuthStore.setState({ session: null });

    const signedIn = await useAuthStore.getState().signIn("user@example.com", "secret123");
    expect(signedIn).toBe(true);
    const tasks = await repo.getCollection<{ title: string }>("tasks");
    expect(tasks.map((t) => t.title)).toContain("Persist me");
    const notes = await repo.getCollection<{ title: string }>("notes");
    expect(notes.map((n) => n.title)).toContain("Hello");
  });

  it("rejects duplicate emails and bad credentials", async () => {
    const auth = useAuthStore.getState();
    expect(await auth.signUp("dup@example.com", "secret123", "One")).toBe(true);
    await auth.signOut();

    expect(await useAuthStore.getState().signUp("dup@example.com", "secret123", "Two")).toBe(false);
    expect(useAuthStore.getState().error).toBe("account.emailInUse");

    expect(await useAuthStore.getState().signIn("dup@example.com", "wrongpass")).toBe(false);
    expect(useAuthStore.getState().error).toBe("account.invalidCredentials");
  });

  it("pushes pending offline changes on next sync", async () => {
    const auth = useAuthStore.getState();
    expect(await auth.signUp("offline@example.com", "secret123", "Off")).toBe(true);

    // Local change while "offline" (sync not called yet).
    await repo.put("tasks", "t2", task("t2", "Made offline"));
    expect((await repo.getOutbox()).length).toBe(1);

    expect(await syncNow()).toBe(true);
    expect((await repo.getOutbox()).length).toBe(0);
    const remote = await getProvider().pull(0);
    expect(remote.map((r) => r.id)).toContain("t2");
  });

  it("never stores demo account passwords in plain text", async () => {
    const auth = useAuthStore.getState();
    expect(await auth.signUp("hash-me@example.com", "super-secret-123", "Hash")).toBe(true);
    const rawUsers = await repo.getMeta("stub:users");
    expect(rawUsers).toBeTruthy();
    expect(rawUsers).not.toContain("super-secret-123");
    const users = JSON.parse(rawUsers ?? "[]") as Record<string, unknown>[];
    const user = users.find((u) => u.email === "hash-me@example.com");
    expect(user?.password).toBeUndefined();
    expect(typeof user?.passwordHash).toBe("string");
    expect(typeof user?.passwordSalt).toBe("string");
    await auth.signOut();
    expect(await useAuthStore.getState().signIn("hash-me@example.com", "super-secret-123")).toBe(true);
  });
});
