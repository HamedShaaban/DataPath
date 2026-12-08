import { describe, expect, it } from "vitest";
import { AUTO_MINUTES, withAutoTime } from "../shared/auto-time";
import { dashboardWeek } from "../shared/dashboard-progress";
import { learningStateSchema, newState } from "../shared/learning";

const now = new Date(2026, 11, 8, 18, 0);

describe("withAutoTime", () => {
  it("counts the first lesson so the weekly goal moves", () => {
    const before = newState();
    const after = withAutoTime(
      before,
      { ...before, firstLesson: { step: 4, completed: true } },
      now
    );
    expect(after.sessions).toEqual([
      { date: now.toISOString(), minutes: AUTO_MINUTES.firstLesson, source: "auto" },
    ]);
    expect(dashboardWeek(after, now).minutes).toBe(AUTO_MINUTES.firstLesson);
    expect(learningStateSchema.parse(after).sessions[0].source).toBe("auto");
  });

  it("merges guided work from the same day into one entry", () => {
    const start = newState();
    const one = withAutoTime(start, { ...start, completed: ["sql-1"] }, now);
    const two = withAutoTime(
      one,
      { ...one, completed: ["sql-1", "sql-2"], passedLabIds: ["lab-a"] },
      new Date(2026, 11, 8, 20, 0)
    );
    expect(two.sessions).toHaveLength(1);
    expect(two.sessions[0].minutes).toBe(
      AUTO_MINUTES.topic * 2 + AUTO_MINUTES.lab
    );
  });

  it("starts a new entry on a new day", () => {
    const start = newState();
    const one = withAutoTime(start, { ...start, completed: ["sql-1"] }, now);
    const two = withAutoTime(
      one,
      { ...one, completedPracticeIds: ["p-1"] },
      new Date(2026, 11, 9, 9, 0)
    );
    expect(two.sessions.map(s => s.minutes)).toEqual([
      AUTO_MINUTES.topic,
      AUTO_MINUTES.practice,
    ]);
  });

  it("counts each new foundations stage", () => {
    const start = newState();
    const answers = { count: "", total: "", average: "", explanation: "" };
    const after = withAutoTime(
      start,
      { ...start, foundationUnits: { [start.profile.sector]: { stage: 2, answers } } },
      now
    );
    expect(after.sessions[0].minutes).toBe(AUTO_MINUTES.foundationStage * 2);
  });

  it("never counts imported progress or manual logs again", () => {
    const start = newState();
    const imported = { ...newState(), completed: ["a", "b", "c"], sessions: [] };
    expect(withAutoTime(start, imported, now)).toBe(imported);
    const manual = {
      ...start,
      completed: ["a"],
      sessions: [{ date: now.toISOString(), minutes: 25, source: "manual" as const }],
    };
    expect(withAutoTime(start, manual, now)).toBe(manual);
  });

  it("leaves unrelated updates alone", () => {
    const start = newState();
    const next = { ...start, profile: { ...start.profile, hoursPerWeek: 10 } };
    expect(withAutoTime(start, next, now)).toBe(next);
  });
});
