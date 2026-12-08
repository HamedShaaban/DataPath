import { describe, expect, it } from "vitest";
import { makePlan, newState, projectFor } from "../shared/learning";
import { nextStep, nextStepTopic } from "../shared/next-step";
import { weeklyStudyPlan } from "../shared/weekly-plan";

const doneIntro = () => {
  const state = newState();
  state.firstLesson = { step: 4, completed: true };
  state.foundationUnits = {
    [state.profile.sector]: {
      stage: 3,
      answers: { count: "", total: "", average: "", explanation: "" },
    },
  };
  return state;
};

describe("nextStep", () => {
  it("starts new learners on the guided basics", () => {
    const state = newState();
    expect(nextStep(state)).toMatchObject({ kind: "basics", step: "first" });
    state.firstLesson = { step: 4, completed: true };
    expect(nextStep(state)).toMatchObject({
      kind: "basics",
      step: "foundations",
      title: { en: "Reliable totals and averages" },
    });
  });

  it("agrees with the first activity of the weekly plan", () => {
    const fresh = newState();
    expect(weeklyStudyPlan(fresh).activities[0].kind).toBe("basics");
    const state = doneIntro();
    const step = nextStep(state);
    expect(step.kind).toBe("lesson");
    expect(weeklyStudyPlan(state).activities[0].topicId).toBe(
      nextStepTopic(step)?.id
    );
  });

  it("puts a topic flagged for review before new lessons", () => {
    const state = doneIntro();
    const first = makePlan(state).topics[0];
    state.completed = [first.id];
    state.reviewTopics = [first.id];
    const step = nextStep(state);
    expect(step).toMatchObject({ kind: "review", title: first.title });
    expect(weeklyStudyPlan(state).activities[0]).toMatchObject({
      kind: "review",
      topicId: first.id,
    });
  });

  it("moves to the project, then to complete, when every topic is done", () => {
    const state = doneIntro();
    state.completed = makePlan(state).topics.map(topic => topic.id);
    const project = projectFor(state.profile);
    expect(nextStep(state)).toMatchObject({
      kind: "project",
      projectId: project.id,
    });
    state.completedProjects = [project.id];
    expect(nextStep(state).kind).toBe("complete");
  });

  it("skips basics for experienced learners", () => {
    const state = newState();
    state.profile.experience = "junior";
    expect(nextStep(state).kind).toBe("lesson");
  });
});
