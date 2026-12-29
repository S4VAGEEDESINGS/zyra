import { describe, expect, it } from "vitest";
import { decryptJson, encryptJson, hashPin, randomSalt } from "./crypto";
import { nextRecurrenceDate } from "../stores/taskStore";

describe("PIN + encrypted backup", () => {
  it("hashes PINs with salt and is deterministic", async () => {
    const salt = randomSalt();
    const a = await hashPin("1234", salt);
    const b = await hashPin("1234", salt);
    const c = await hashPin("9999", salt);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(64);
  });

  it("encrypts and decrypts backups with a password", async () => {
    const payload = { app: "zyra", version: 2, items: [{ collection: "tasks", id: "t1" }] };
    const encrypted = await encryptJson(payload, "secret-pass");
    expect(encrypted.encrypted).toBe(true);
    expect(encrypted.data).not.toContain("tasks");
    const decrypted = (await decryptJson(encrypted, "secret-pass")) as typeof payload;
    expect(decrypted).toEqual(payload);
    await expect(decryptJson(encrypted, "wrong-pass")).rejects.toBeTruthy();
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
