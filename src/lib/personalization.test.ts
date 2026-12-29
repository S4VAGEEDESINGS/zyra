import { describe, expect, it } from "vitest";
import { eventOccursOn } from "./eventRecurrence";
import {
  BACKGROUNDS,
  CARD_STYLES,
  FONTS,
  SIDEBAR_STYLES,
  THEME_PACKS,
  THEMES,
} from "./themes";
import type { CalendarEvent } from "../types";

function ev(date: string, recurrence: CalendarEvent["recurrence"]): CalendarEvent {
  return {
    id: "e1",
    title: "Event",
    description: "",
    date,
    startTime: "09:00",
    endTime: "10:00",
    color: "#ef4444",
    recurrence,
    createdAt: "",
    updatedAt: "",
  };
}

describe("calendar event recurrence", () => {
  it("matches non recurring and daily events", () => {
    const once = ev("2026-03-10", "none");
    expect(eventOccursOn(once, "2026-03-10")).toBe(true);
    expect(eventOccursOn(once, "2026-03-11")).toBe(false);
    const daily = ev("2026-03-10", "daily");
    expect(eventOccursOn(daily, "2026-03-11")).toBe(true);
    expect(eventOccursOn(daily, "2026-03-09")).toBe(false);
  });

  it("matches weekly, monthly (including short months) and yearly", () => {
    const weekly = ev("2026-03-02", "weekly");
    expect(eventOccursOn(weekly, "2026-03-09")).toBe(true);
    expect(eventOccursOn(weekly, "2026-03-10")).toBe(false);
    const monthly = ev("2026-01-31", "monthly");
    expect(eventOccursOn(monthly, "2026-02-28")).toBe(true);
    const yearly = ev("2026-07-04", "yearly");
    expect(eventOccursOn(yearly, "2027-07-04")).toBe(true);
    expect(eventOccursOn(yearly, "2027-07-05")).toBe(false);
  });
});

describe("personalization data consistency", () => {
  it("theme packs reference existing backgrounds, fonts, card and sidebar styles", () => {
    const bgIds = new Set(BACKGROUNDS.map((b) => b.id));
    const fontIds = new Set(FONTS.map((f) => f.id));
    const cardIds = new Set(CARD_STYLES.map((c) => c.id));
    const sidebarIds = new Set(SIDEBAR_STYLES.map((s) => s.id));
    for (const pack of THEME_PACKS) {
      expect(bgIds.has(pack.bgId)).toBe(true);
      expect(fontIds.has(pack.fontId)).toBe(true);
      expect(cardIds.has(pack.cardStyle)).toBe(true);
      expect(sidebarIds.has(pack.sidebarStyle)).toBe(true);
      expect(pack.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
    for (const theme of THEMES) {
      expect(theme.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });
});
