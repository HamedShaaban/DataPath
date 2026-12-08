import type { Copy } from "./catalog";
import { nextIntroStep } from "./intro-progress";
import { makePlan, projectFor, type LearningState } from "./learning";

type PlanTopic = ReturnType<typeof makePlan>["topics"][number];

/**
 * The single "what should I do next" answer used by Overview, Roadmap,
 * the coach page and the weekly plan, so every screen agrees.
 * Order: introductory basics, then a topic flagged for review, then the next
 * unlocked lesson, then the path project.
 */
export type NextStep =
  | { kind: "basics"; step: "first" | "foundations"; title: Copy }
  | { kind: "review" | "lesson"; topic: PlanTopic; title: Copy }
  | { kind: "project"; projectId: string; title: Copy; hours: number }
  | { kind: "complete"; title: Copy };

const basicsTitle: Record<"first" | "foundations", Copy> = {
  first: { en: "Your first look at data", ar: "خطوتك الأولى مع البيانات" },
  foundations: { en: "Reliable totals and averages", ar: "مجاميع ومتوسطات موثوقة" },
};

export function nextStep(
  state: LearningState,
  plan: ReturnType<typeof makePlan> = makePlan(state)
): NextStep {
  const intro = nextIntroStep(state);
  if (intro) return { kind: "basics", step: intro, title: basicsTitle[intro] };
  const unlocked = (topic: PlanTopic) =>
    topic.prerequisites.every(id => state.completed.includes(id));
  const review = plan.topics.find(
    topic => state.reviewTopics.includes(topic.id) && unlocked(topic)
  );
  if (review) return { kind: "review", topic: review, title: review.title };
  const lesson = plan.topics.find(topic => !topic.done && unlocked(topic));
  if (lesson) return { kind: "lesson", topic: lesson, title: lesson.title };
  const project = projectFor(state.profile);
  if (!state.completedProjects.includes(project.id))
    return {
      kind: "project",
      projectId: project.id,
      title: project.title,
      hours: project.hours,
    };
  return {
    kind: "complete",
    title: { en: "Keep your skills sharp", ar: "حافظ على مهاراتك" },
  };
}

/** The topic a step points at, if any. */
export function nextStepTopic(step: NextStep) {
  return step.kind === "lesson" || step.kind === "review" ? step.topic : undefined;
}
