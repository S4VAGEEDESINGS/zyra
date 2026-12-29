import { describe, expect, it } from "vitest";
import { reorderCards } from "../stores/projectCardStore";
import type { ProjectCard } from "../types";

const now = new Date().toISOString();

function card(id: string, column: ProjectCard["column"], order: number, projectId = "p1"): ProjectCard {
  return {
    id,
    projectId,
    kind: "note",
    title: id,
    content: "",
    color: "#fbbf24",
    column,
    order,
    done: false,
    createdAt: now,
    updatedAt: now,
  };
}

describe("reorderCards (tablero drag & drop)", () => {
  it("moves a card to another column at the end and renumbers order", () => {
    const cards = [card("a", "ideas", 1), card("b", "todo", 1), card("c", "todo", 2)];
    const next = reorderCards(cards, "a", "todo", null);
    const todo = next.filter((c) => c.column === "todo").sort((x, y) => x.order - y.order);
    expect(todo.map((c) => c.id)).toEqual(["b", "c", "a"]);
    expect(todo.map((c) => c.order)).toEqual([1, 2, 3]);
    expect(next.find((c) => c.id === "a")?.column).toBe("todo");
  });

  it("inserts before a target card and marks done when dropped in done", () => {
    const cards = [card("a", "todo", 1), card("b", "todo", 2), card("x", "done", 1), card("other", "todo", 1, "p2")];
    const next = reorderCards(cards, "b", "done", "x");
    const done = next.filter((c) => c.column === "done").sort((u, v) => u.order - v.order);
    expect(done.map((c) => c.id)).toEqual(["b", "x"]);
    expect(done.every((c) => c.done)).toBe(true);
    expect(next.find((c) => c.id === "b")?.done).toBe(true);
    // Cards from other projects are untouched
    expect(next.find((c) => c.id === "other")?.column).toBe("todo");
  });
});
