import { describe, expect, it } from "vitest";
import { ALL_HABIT_DAYS, habitDays, isHabitScheduled } from "../stores/habitStore";

describe("habit schedule", () => {
  it("defaults to every day when no days are stored", () => {
    expect(habitDays({})).toEqual(ALL_HABIT_DAYS);
    expect(habitDays({ days: [] })).toEqual(ALL_HABIT_DAYS);
    expect(isHabitScheduled({}, "2026-12-29")).toBe(true);
  });

  it("only allows marking scheduled weekdays", () => {
    const habit = { days: [1, 3, 5] };
    // 2026-12-28 is Monday, 2026-12-29 Tuesday, 2026-12-30 Wednesday
    expect(isHabitScheduled(habit, "2026-12-28")).toBe(true);
    expect(isHabitScheduled(habit, "2026-12-29")).toBe(false);
    expect(isHabitScheduled(habit, "2026-12-30")).toBe(true);
    expect(isHabitScheduled(habit, new Date(2026, 11, 31))).toBe(false);
  });
});
