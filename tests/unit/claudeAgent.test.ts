import { describe, expect, it } from "vitest";
import { apiPathFor } from "@/lib/apiRoutes";
import { buildTimeline, centsToDollars, isClaudeBot, isRunActive, mentionsClaude, type ClaudeRunStep } from "@/lib/claudeAgent";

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

const step = (id: string, kind: ClaudeRunStep["kind"], title = id): ClaudeRunStep => ({ id, kind, title, detail: null, isError: false, createdAt: "2026-12-21T10:00:00.000Z" });

describe("buildTimeline", () => {
  it("folds consecutive calls into one block of work and pairs each result with its call", () => {
    const blocks = buildTimeline([step("m1", "message"), step("c1", "command"), step("r1", "result"), step("c2", "tool"), step("r2", "result"), step("m2", "message")]);
    expect(blocks.map((b) => b.type)).toEqual(["message", "work", "message"]);
    const work = blocks[1];
    expect(work?.type === "work" && work.items.map((i) => [i.call.id, i.result?.id])).toEqual([["c1", "r1"], ["c2", "r2"]]);
  });

  it("leaves a call without a result while it is still running, and starts new work after a message", () => {
    const blocks = buildTimeline([step("c1", "command"), step("m1", "message"), step("c2", "command")]);
    expect(blocks.map((b) => b.type)).toEqual(["work", "message", "work"]);
    const first = blocks[0];
    expect(first?.type === "work" && first.items[0]?.result).toBeNull();
  });

  it("gives a late result to the last block of work, and keeps follow-ups as the person's own entries", () => {
    const blocks = buildTimeline([step("c1", "command"), step("m1", "message"), step("r1", "result"), step("u1", "user")]);
    const work = blocks[0];
    expect(work?.type === "work" && work.items[0]?.result?.id).toBe("r1");
    expect(blocks.map((b) => b.type)).toEqual(["work", "message", "user"]);
  });

  it("is empty for a run with no steps yet", () => {
    expect(buildTimeline([])).toEqual([]);
  });
});
