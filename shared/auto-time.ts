import type { LearningState } from "./learning";

/**
 * Conservative minutes credited when the learner finishes guided work, so the
 * weekly goal moves without typing minutes by hand. These are estimates of
 * focused time, shown to the learner as "counted automatically".
 */
export const AUTO_MINUTES = {
  firstLesson: 15,
  foundationStage: 10,
  topic: 30,
  practice: 10,
  lab: 10,
} as const;

const MAX_SESSION_MINUTES = 480;

const newItems = (before: string[], after: string[]) => {
  const seen = new Set(before);
  return new Set(after.filter(id => !seen.has(id))).size;
};

/** Minutes of guided work finished between two states. */
export function autoMinutes(prev: LearningState, next: LearningState) {
  let minutes = 0;
  if (!prev.firstLesson?.completed && next.firstLesson?.completed)
    minutes += AUTO_MINUTES.firstLesson;
  for (const [sector, unit] of Object.entries(next.foundationUnits ?? {})) {
    const before =
      prev.foundationUnits?.[sector as keyof typeof prev.foundationUnits]?.stage ?? 0;
    minutes += Math.max(0, (unit?.stage ?? 0) - before) * AUTO_MINUTES.foundationStage;
  }
  minutes += newItems(prev.completed, next.completed) * AUTO_MINUTES.topic;
  minutes +=
    newItems(prev.completedPracticeIds, next.completedPracticeIds) *
    AUTO_MINUTES.practice;
  minutes += newItems(prev.passedLabIds, next.passedLabIds) * AUTO_MINUTES.lab;
  return minutes;
}

const sameLocalDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/**
 * Adds an automatic study session for guided work finished in this update.
 * Updates that replace the session log themselves (imports, manual logging,
 * restoring a guest workspace) are left untouched, so imported progress is
 * never counted again. Automatic minutes from the same day merge into one entry.
 */
export function withAutoTime(
  prev: LearningState,
  next: LearningState,
  now = new Date()
): LearningState {
  if (next.sessions !== prev.sessions) return next;
  const minutes = autoMinutes(prev, next);
  if (!minutes) return next;
  const sessions = [...next.sessions];
  const last = sessions.at(-1);
  if (
    last?.source === "auto" &&
    sameLocalDay(new Date(last.date), now) &&
    last.minutes + minutes <= MAX_SESSION_MINUTES
  ) {
    sessions[sessions.length - 1] = { ...last, minutes: last.minutes + minutes };
  } else {
    sessions.push({
      date: now.toISOString(),
      minutes: Math.min(MAX_SESSION_MINUTES, minutes),
      source: "auto",
    });
  }
  return { ...next, sessions: sessions.slice(-365) };
}
