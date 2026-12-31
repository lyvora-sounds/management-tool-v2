import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";
import { centsToDollars, isClaudeBot, isRunActive, mentionsClaude, runTurns, threadTurns, withoutReports, type ClaudeRun, type ClaudeRunStep } from "@/lib/claudeAgent";

describe("Claude agent routes", () => {
  it.each([
    ["GET", "/api/organizations/o1/claude-agent", "/v1/organizations/o1/claude-agent"],
    ["PUT", "/api/organizations/o1/claude-agent", "/v1/organizations/o1/claude-agent"],
    ["DELETE", "/api/organizations/o1/claude-agent/key", "/v1/organizations/o1/claude-agent/key"],
    ["PUT", "/api/me/claude-key", "/v1/me/claude-key"],
    ["DELETE", "/api/me/claude-key", "/v1/me/claude-key"],
    ["GET", "/api/boards/b1/claude-agent", "/v1/boards/b1/claude-agent"],
    ["GET", "/api/tasks/t1/claude-runs", "/v1/tasks/t1/claude-runs"],
    ["POST", "/api/tasks/t1/claude-runs", "/v1/tasks/t1/claude-runs"],
    ["POST", "/api/claude-runs/r1/stop", "/v1/claude-runs/r1/stop"],
    ["POST", "/api/claude-runs/r1/messages", "/v1/claude-runs/r1/messages"],
    ["GET", "/api/claude-runs/r1/diff", "/v1/claude-runs/r1/diff"],
  ])("%s %s goes to %s", (method, from, to) => {
    expect(apiPathFor(method, from)).toBe(to);
  });

  it("does not map methods the API does not have", () => {
    expect(apiPathFor("DELETE", "/api/tasks/t1/claude-runs")).toBeNull();
  });
});

describe("Claude agent helpers", () => {
  it("knows which runs are still going", () => {
    expect(["starting", "running"].every((s) => isRunActive(s as never))).toBe(true);
    expect(["completed", "failed", "stopped", "budget_reached"].some((s) => isRunActive(s as never))).toBe(false);
  });
  it("recognizes the Claude bot only by its address", () => {
    expect(isClaudeBot({ email: "claude@agent.kikiboard.local" })).toBe(true);
    expect(isClaudeBot({ email: "kiki@agent.kikiboard.local" })).toBe(false);
    expect(isClaudeBot({ email: "claude@example.com" })).toBe(false);
    expect(isClaudeBot(null)).toBe(false);
  });
  it("finds an @Claude mention as a word, not inside another", () => {
    expect(mentionsClaude("@Claude update the docs")).toBe(true);
    expect(mentionsClaude("thanks (@claude)")).toBe(true);
    expect(mentionsClaude("mail@claude.com or @claudette")).toBe(false);
  });
  it("shows cents as dollars", () => {
    expect(centsToDollars(1)).toBe("$0.01");
    expect(centsToDollars(50)).toBe("$0.50");
    expect(centsToDollars(500)).toBe("$5.00");
  });
});

const at = (minute: number) => new Date(Date.UTC(2026, 11, 22, 10, minute)).toISOString();
const step = (id: string, kind: ClaudeRunStep["kind"], title = id, minute = 0): ClaudeRunStep => ({ id, kind, title, detail: null, isError: false, createdAt: at(minute) });
const run = (steps: ClaudeRunStep[], over: Partial<ClaudeRun> = {}): ClaudeRun => ({
  id: "r1", taskId: "t1", status: "completed", instruction: "", model: "m", keySource: "organization", budgetCents: 50, costCents: 1, error: null, branch: "KI-1", prUrl: null, prError: null, summary: null,
  startedBy: { id: "u1", name: "Ana" }, createdAt: at(0), finishedAt: at(9), steps, files: [], proposals: [], ...over,
});

describe("runTurns", () => {
  const first = [step("prompt", "user"), step("m1", "message", "I will look"), step("c1", "command"), step("r1", "result"), step("done", "message", "All done", 2)];

  it("shows what Claude did apart from what it said at the end, and never the prompt it was given", () => {
    const [turn, ...rest] = runTurns(run(first));
    expect(rest).toEqual([]);
    expect(turn).toMatchObject({ answer: "All done", active: false, last: true, at: at(9) });
    expect(turn!.trace.map((row) => (row.type === "work" ? [row.call.id, row.result?.id] : row.text))).toEqual(["I will look", ["c1", "r1"]]);
    expect(JSON.stringify(turn!.trace)).not.toContain("prompt");
  });

  it("puts each file under the answer that made it", () => {
    const file = (id: string, seconds: number) => ({ id, filename: `${id}.pdf`, sizeBytes: 1, attachmentId: id, createdAt: at(seconds) });
    const steps = [...first, step("more", "user", "", 5), step("done2", "message", "Updated", 8)];
    const turns = runTurns(run(steps, { files: [file("a", 3), file("b", 9)] }));
    expect(turns.map((turn) => turn.files.map((f) => f.id))).toEqual([["a"], ["b"]]);
  });

  it("has no answer while it works: the last message is one more step", () => {
    const [turn] = runTurns(run(first, { status: "running", finishedAt: null }));
    expect(turn).toMatchObject({ answer: null, active: true });
    expect(turn!.trace).toHaveLength(3);
  });

  it("gives each follow-up its own answer; the outcome belongs to the last one", () => {
    const turns = runTurns(run([...first, step("more", "user"), step("c2", "command"), step("r2", "result"), step("done2", "message", "Tests added", 8)]));
    expect(turns.map((t) => [t.answer, t.last, t.at])).toEqual([["All done", false, at(2)], ["Tests added", true, at(9)]]);
    const waiting = runTurns(run([...first, step("more", "user")], { status: "running", finishedAt: null }));
    expect(waiting.map((t) => [t.answer, t.active, t.trace.length])).toEqual([["All done", false, 2], [null, true, 0]]);
  });

  it("shows a run that has no steps yet, or that ended without a word", () => {
    expect(runTurns(run([], { status: "starting", finishedAt: null }))).toMatchObject([{ active: true, trace: [], answer: null }]);
    expect(runTurns(run([step("p", "user"), step("c", "command")], { status: "failed" }))).toMatchObject([{ active: false, answer: null }]);
  });
});

describe("withoutReports", () => {
  const claude = { email: "claude@agent.kikiboard.local" };
  const turns = runTurns(run([step("p", "user"), step("done", "message", "All done")]));
  const comment = (content: string, minute: number, user = claude) => ({ content, createdAt: at(minute), user });

  it("leaves out only the comment that repeats an answer already in the thread", () => {
    const kept = [comment("I could not start: no key.", 9), comment("All done", 30), comment("All done", 9, { email: "ana@example.com" })];
    expect(withoutReports([comment("All done\n\nPull request: https://x/1", 9), ...kept], turns)).toEqual(kept);
  });

  it("leaves out the report of a run that failed, because the entry says why", () => {
    const failed = runTurns(run([step("c", "command")], { status: "failed", error: "The session ended" }));
    expect(withoutReports([comment("I could not finish: The session ended.", 9)], failed)).toEqual([]);
  });
});

describe("threadTurns", () => {
  it("says why each later conversation is a new one", () => {
    const runs = [
      run([], { id: "r3", createdAt: at(20), branch: null }),
      run([], { id: "r2", createdAt: at(10) }),
      run([], { id: "r1", createdAt: at(0), status: "budget_reached" }),
    ];
    expect(threadTurns(runs).map((turn) => turn.newConversation)).toEqual([null, "budget_reached", "repository"]);
  });
});
