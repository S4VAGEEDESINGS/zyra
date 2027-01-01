import { describe, expect, it } from "vitest";
import {
  decryptJson,
  decryptWithKey,
  encryptJson,
  encryptWithKey,
  generateDataKey,
  hashPassword,
  hashPin,
  importDataKey,
  isLegacyPinHash,
  randomSalt,
  verifyPassword,
  verifyPin,
} from "./crypto";
import { nextRecurrenceDate } from "../stores/taskStore";

describe("PIN hashing", () => {
  it("hashes PINs with PBKDF2 and salt, and verifies them", async () => {
    const salt = randomSalt();
    const a = await hashPin("1234", salt, 5000);
    const b = await hashPin("1234", salt, 5000);
    const c = await hashPin("9999", salt, 5000);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain("1234");
    expect(await verifyPin("1234", salt, a, 5000)).toBe(true);
    expect(await verifyPin("9999", salt, a, 5000)).toBe(false);
  });

  it("still accepts legacy SHA-256 PIN hashes for migration", async () => {
    const salt = "legacy-salt";
    const data = new TextEncoder().encode(`zyra:${salt}:4321`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    const legacy = Array.from(new Uint8Array(digest))
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    expect(isLegacyPinHash(legacy)).toBe(true);
    expect(await verifyPin("4321", salt, legacy)).toBe(true);
    expect(await verifyPin("0000", salt, legacy)).toBe(false);
  });
});

describe("password hashing", () => {
  it("hashes and verifies passwords with PBKDF2", async () => {
    const salt = randomSalt();
    const hash = await hashPassword("secret123", salt, 5000);
    expect(hash).not.toContain("secret123");
    expect(await verifyPassword("secret123", salt, hash, 5000)).toBe(true);
    expect(await verifyPassword("wrong", salt, hash, 5000)).toBe(false);
  });
});

describe("encrypted backup", () => {
  it("encrypts and decrypts backups with a password", async () => {
    const payload = { app: "zyra", version: 2, items: [{ collection: "tasks", id: "t1" }] };
    const encrypted = await encryptJson(payload, "secret-pass");
    expect(encrypted.encrypted).toBe(true);
    expect(encrypted.data).not.toContain("tasks");
    expect(encrypted.iterations).toBeGreaterThanOrEqual(200000);
    const decrypted = (await decryptJson(encrypted, "secret-pass")) as typeof payload;
    expect(decrypted).toEqual(payload);
    await expect(decryptJson(encrypted, "wrong-pass")).rejects.toBeTruthy();
  });
});

describe("local data encryption", () => {
  it("encrypts and decrypts strings with an AES-256 key", async () => {
    const key = await importDataKey(await generateDataKey());
    const plain = JSON.stringify({ title: "Secreto", token: "abc123" });
    const encrypted = await encryptWithKey(plain, key);
    expect(encrypted).not.toContain("Secreto");
    expect(encrypted).not.toContain("abc123");
    const decrypted = await decryptWithKey(encrypted, key);
    expect(decrypted).toBe(plain);
  });
});

describe("task recurrence", () => {
  it("computes the next due date for each recurrence", () => {
    expect(nextRecurrenceDate("2026-01-10", "daily")).toBe("2026-01-11");
    expect(nextRecurrenceDate("2026-01-10", "weekly")).toBe("2026-01-17");
    expect(nextRecurrenceDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(nextRecurrenceDate("2026-01-10", "none")).toBe("2026-01-10");
  });
});
