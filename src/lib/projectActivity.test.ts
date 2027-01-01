import { describe, expect, it } from "vitest";
import type { ProjectCard, SharedProjectDoc } from "../types";
import {
  MAX_PROJECT_ACTIVITY,
  appendActivity,
  diffCardActivities,
  makeActivity,
} from "./projectActivity";

const actor = { id: "u1", name: "Ana", email: "Ana@Zyra.local" };

function card(id: string, column: ProjectCard["column"], title = id): ProjectCard {
  const now = new Date().toISOString();
  return {
    id,
    projectId: "p1",
    kind: "note",
    title,
    content: "",
    color: "#fbbf24",
    column,
    order: 1,
    done: false,
    createdAt: now,
    updatedAt: now,
  };
}

describe("project activity", () => {
  it("diffs added, moved, updated and deleted cards", () => {
    const before = [card("a", "ideas", "Idea A"), card("b", "todo", "Tarea B"), card("c", "todo", "Vieja")];
    const after = [
      card("a", "doing", "Idea A"),
      card("b", "todo", "Tarea B editada"),
      card("d", "ideas", "Nueva"),
    ];
    const events = diffCardActivities(before, after, actor);
    expect(events.map((e) => [e.type, e.target])).toEqual([
      ["card_moved", "Idea A"],
      ["card_updated", "Tarea B editada"],
      ["card_added", "Nueva"],
      ["card_deleted", "Vieja"],
    ]);
    expect(events.every((e) => e.actorEmail === "ana@zyra.local")).toBe(true);
  });

  it("ignores pure reorder changes", () => {
    const before = [card("a", "todo"), card("b", "todo")];
    const after = [{ ...card("a", "todo"), order: 2 }, { ...card("b", "todo"), order: 1 }];
    expect(diffCardActivities(before, after, actor)).toEqual([]);
  });

  it("caps stored activity to the newest entries", () => {
    const base = { activity: [] } as unknown as SharedProjectDoc;
    const entries = Array.from({ length: MAX_PROJECT_ACTIVITY + 5 }, (_, i) =>
      makeActivity(actor, "chat_note", String(i)),
    );
    const doc = appendActivity(base, entries);
    expect(doc.activity).toHaveLength(MAX_PROJECT_ACTIVITY);
    expect(doc.activity?.[0].target).toBe("5");
  });
});
