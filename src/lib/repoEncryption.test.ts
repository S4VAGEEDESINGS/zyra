import { describe, expect, it } from "vitest";
import { LocalRepository } from "./repo";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    raw: map,
  };
}

describe("encrypted local repository", () => {
  it("stores items and metadata encrypted at rest and decrypts on read", async () => {
    const storage = memoryStorage();
    const repo = new LocalRepository(storage);
    await repo.init();
    await repo.put("notes", "n1", { title: "Contraseña", content: "secreto" });
    await repo.setMeta("custom", "token-super-secreto");

    const raw = storage.raw.get("zyra.local.db.v1") ?? "";
    expect(raw).not.toContain("secreto");
    expect(raw).not.toContain("Contraseña");
    expect(raw).not.toContain("token-super-secreto");
    expect(raw).toContain("zenc:v1:");

    const item = await repo.getItem("notes", "n1");
    expect(item?.data).toEqual({ title: "Contraseña", content: "secreto" });
    expect(await repo.getMeta("custom")).toBe("token-super-secreto");

    // A fresh instance with the same storage can still read its data.
    const reopened = new LocalRepository(storage);
    await reopened.init();
    expect(await reopened.getMeta("custom")).toBe("token-super-secreto");
    expect((await reopened.getCollection<{ content: string }>("notes"))[0].content).toBe("secreto");
  });

  it("migrates legacy plaintext items to encrypted storage", async () => {
    const storage = memoryStorage();
    storage.setItem(
      "zyra.local.db.v1",
      JSON.stringify({
        items: {
          "notes\u0000old": {
            collection: "notes",
            id: "old",
            data: { title: "Legacy", content: "plain secret" },
            updatedAt: 100,
            deletedAt: null,
          },
        },
        meta: { "stub:session": '{"userId":"u1"}' },
      }),
    );
    const repo = new LocalRepository(storage);
    await repo.init();
    const raw = storage.raw.get("zyra.local.db.v1") ?? "";
    expect(raw).not.toContain("plain secret");
    expect(raw).not.toContain("Legacy");
    expect(raw).not.toContain('"userId":"u1"');
    expect((await repo.getItem("notes", "old"))?.data).toEqual({
      title: "Legacy",
      content: "plain secret",
    });
    expect(await repo.getMeta("stub:session")).toBe('{"userId":"u1"}');
  });
});
