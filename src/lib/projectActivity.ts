import type {
  ProjectActivity,
  ProjectActivityType,
  ProjectCard,
  SharedProjectDoc,
} from "../types";
import { newId } from "./ids";
import { nowISO } from "./date";

export const MAX_PROJECT_ACTIVITY = 80;

export interface ActivityActor {
  id: string;
  name: string;
  email: string;
}

export function makeActivity(
  actor: ActivityActor,
  type: ProjectActivityType,
  target?: string,
  detail?: string,
): ProjectActivity {
  return {
    id: newId("act"),
    actorId: actor.id,
    actorName: actor.name,
    actorEmail: actor.email.toLowerCase(),
    type,
    ...(target ? { target } : {}),
    ...(detail ? { detail } : {}),
    createdAt: nowISO(),
  };
}

export function appendActivity(
  doc: SharedProjectDoc,
  entries: ProjectActivity[],
): SharedProjectDoc {
  if (entries.length === 0) return doc;
  const merged = [...(doc.activity ?? []), ...entries];
  return {
    ...doc,
    activity: merged.slice(-MAX_PROJECT_ACTIVITY),
  };
}

export function diffCardActivities(
  before: ProjectCard[],
  after: ProjectCard[],
  actor: ActivityActor,
): ProjectActivity[] {
  const out: ProjectActivity[] = [];
  const beforeMap = new Map(before.map((c) => [c.id, c]));
  const afterMap = new Map(after.map((c) => [c.id, c]));
  for (const card of after) {
    const prev = beforeMap.get(card.id);
    if (!prev) {
      out.push(makeActivity(actor, "card_added", card.title || "—"));
      continue;
    }
    if (prev.column !== card.column) {
      out.push(makeActivity(actor, "card_moved", card.title || prev.title || "—", card.column));
      continue;
    }
    const changed =
      prev.title !== card.title ||
      prev.content !== card.content ||
      prev.kind !== card.kind ||
      prev.color !== card.color ||
      prev.done !== card.done;
    if (changed) {
      out.push(makeActivity(actor, "card_updated", card.title || prev.title || "—"));
    }
  }
  for (const prev of before) {
    if (!afterMap.has(prev.id)) {
      out.push(makeActivity(actor, "card_deleted", prev.title || "—"));
    }
  }
  return out.slice(0, 8);
}
