import { describe, expect, it } from "vitest";
import type { ProjectChatNote } from "../types";
import {
  formatChatBytes,
  isAttachmentExpired,
  nextChatExpiry,
  pruneExpiredChat,
} from "./projectChat";

const now = Date.parse("2027-01-01T12:00:00.000Z");
const past = "2027-01-01T11:00:00.000Z";
const future = "2027-01-01T13:00:00.000Z";

function note(
  id: string,
  text: string,
  expiresAt: string | null,
): ProjectChatNote {
  return {
    id,
    authorId: "u1",
    authorName: "Tester",
    authorEmail: "t@zyra.local",
    text,
    color: "#fef08a",
    createdAt: past,
    attachments: [
      {
        id: `att-${id}`,
        name: "file.txt",
        type: "text/plain",
        size: 2048,
        dataUrl: "data:text/plain;base64,aGk=",
        expiresAt,
      },
    ],
  };
}

describe("project chat file expiry", () => {
  it("keeps forever files, removes expired ones and drops empty notes", () => {
    const forever = note("n1", "hola", null);
    const expiredWithText = note("n2", "sigue aquí", past);
    const expiredOnlyFile = note("n3", "", past);
    const stillValid = note("n4", "", future);
    const result = pruneExpiredChat(
      [forever, expiredWithText, expiredOnlyFile, stillValid],
      now,
    );
    expect(result.changed).toBe(true);
    expect(result.chat.map((n) => n.id)).toEqual(["n1", "n2", "n4"]);
    expect(result.chat.find((n) => n.id === "n2")?.attachments).toEqual([]);
    expect(result.chat.find((n) => n.id === "n2")?.text).toBe("sigue aquí");
    expect(result.chat.find((n) => n.id === "n4")?.attachments).toHaveLength(1);
  });

  it("reports no change when nothing is expired and finds the next expiry", () => {
    const chat = [note("a", "x", null), note("b", "y", future)];
    const result = pruneExpiredChat(chat, now);
    expect(result.changed).toBe(false);
    expect(nextChatExpiry(chat, now)).toBe(Date.parse(future));
    expect(isAttachmentExpired({ expiresAt: past }, now)).toBe(true);
    expect(isAttachmentExpired({ expiresAt: null }, now)).toBe(false);
  });

  it("formats file sizes", () => {
    expect(formatChatBytes(512)).toBe("512 B");
    expect(formatChatBytes(2048)).toBe("2 KB");
    expect(formatChatBytes(1024 * 1024)).toBe("1.0 MB");
  });
});
