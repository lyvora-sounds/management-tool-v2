import { describe, expect, it } from "vitest";
import {
  agentAsPerson,
  agentEndpoint,
  canAnswerRun,
  canStopRun,
  hasOpenRun,
  isRunOver,
  reportedSteps,
  runToShow,
  runTone,
  type ApiAgentRun,
} from "@/lib/agents";

const run = (over: Partial<ApiAgentRun> = {}): ApiAgentRun => ({
  id: "r1", taskId: "t1", status: "created", agent: { id: "a1", name: "Claude", kind: "claude" }, startedById: "u1",
  createdAt: "2026-12-18T10:00:00.000Z", lastActivityAt: "2026-12-18T10:00:00.000Z", endedAt: null, sessionUrl: null, wakeError: null,
  activities: [{ id: "x1", type: "prompt", text: "Work on ticket KI-00001", commentId: null, createdAt: "2026-12-18T10:00:00.000Z" }],
  ...over,
});

describe("what a person can do with a run", () => {
  it.each([
    ["created", true, false, false],
    ["in_progress", true, false, false],
    ["awaiting", true, true, false],
    ["stale", true, false, false],
    ["stopping", false, false, false],
    ["completed", false, false, true],
    ["stopped", false, false, true],
    ["failed", false, false, true],
  ])("%s: stop %s, answer %s, over %s", (status, stop, answer, over) => {
    expect(canStopRun(status)).toBe(stop);
    expect(canAnswerRun(status)).toBe(answer);
    expect(isRunOver(status)).toBe(over);
  });
});

describe("runTone", () => {
  it.each([
    ["created", "working"], ["in_progress", "working"], ["awaiting", "waiting"], ["completed", "done"],
    ["failed", "failed"], ["stopped", "stopped"], ["stopping", "stopped"], ["stale", "quiet"], ["something new", "working"],
  ])("%s is %s", (status, tone) => expect(runTone(status)).toBe(tone));
});

describe("runToShow", () => {
  it("is the newest run that is still open, else the newest one, else nothing", () => {
    expect(runToShow([run({ id: "new", status: "completed" }), run({ id: "open", status: "awaiting" }), run({ id: "old", status: "created" })])?.id).toBe("open");
    expect(runToShow([run({ id: "new", status: "failed" }), run({ id: "old", status: "completed" })])?.id).toBe("new");
    expect(runToShow([])).toBeNull();
  });
  it("hasOpenRun says whether the screen should keep looking", () => {
    expect(hasOpenRun([run({ status: "completed" })])).toBe(false);
    expect(hasOpenRun([run({ status: "completed" }), run({ status: "stale" })])).toBe(true);
    expect(hasOpenRun([])).toBe(false);
  });
});

describe("reportedSteps", () => {
  it("leaves out the prompt the run started with, and keeps the rest in order, answers included", () => {
    const steps = reportedSteps(run({ activities: [
      { id: "1", type: "prompt", text: "Work", commentId: null, createdAt: "" },
      { id: "2", type: "thought", text: "Reading", commentId: null, createdAt: "" },
      { id: "3", type: "elicitation", text: "Which?", commentId: "c1", createdAt: "" },
      { id: "4", type: "prompt", text: "Postgres", commentId: "c2", createdAt: "" },
    ] }));
    expect(steps.map((s) => s.id)).toEqual(["2", "3", "4"]);
  });

  it("does not repeat the final answer when it is already a comment", () => {
    const steps = reportedSteps(run({ activities: [
      { id: "1", type: "prompt", text: "Work", commentId: null, createdAt: "" },
      { id: "2", type: "action", text: "Edited a file", commentId: null, createdAt: "" },
      { id: "3", type: "response", text: "Done", commentId: "c9", createdAt: "" },
    ] }));
    expect(steps.map((s) => s.id)).toEqual(["2"]);
  });
  it("keeps everything when the first activity is not a prompt", () => {
    expect(reportedSteps(run({ activities: [{ id: "1", type: "thought", text: "x", commentId: null, createdAt: "" }] }))).toHaveLength(1);
  });
});

describe("agents as people and their address", () => {
  it("an agent is picked and mentioned like a person, by the id of its bot user, and has no email", () => {
    expect(agentAsPerson({ userId: "ua1", name: "Claude" })).toEqual({ id: "ua1", name: "Claude", email: "" });
  });
  it("the address is the board's MCP address", () => {
    expect(agentEndpoint("https://kikiboard.xyz", "b1")).toBe("https://kikiboard.xyz/api/mcp/board/b1");
    expect(agentEndpoint("", "b1")).toBe("/api/mcp/board/b1");
  });
});
