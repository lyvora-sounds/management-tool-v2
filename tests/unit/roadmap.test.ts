import { describe, expect, it } from "vitest";
import { toQuarterRanges } from "@/lib/boardQuarters";
import {
  chainOf,
  criticalPath,
  edgePath,
  findConflicts,
  groupTasks,
  layoutRoadmap,
  localDay,
  roundedPath,
  scheduleOf,
  type RoadmapEdge,
  type RoadmapTask,
  type Schedule,
} from "@/lib/roadmap";

const day = (iso: string) => localDay(new Date(`${iso}T12:00:00`));

function task(id: string, patch: Partial<RoadmapTask> = {}): RoadmapTask {
  return {
    id,
    key: `KI-${id}`,
    title: `Ticket ${id}`,
    completed: false,
    startDate: null,
    dueDate: null,
    quarter: null,
    epicId: null,
    assigneeId: null,
    ...patch,
  };
}

const quarters = toQuarterRanges([
  { key: "2027-Q1", startDate: "2027-01-01T00:00:00.000Z", endDate: "2027-03-31T23:59:59.999Z" },
  { key: "2027-Q2", startDate: "2027-04-01T00:00:00.000Z", endDate: "2027-06-30T23:59:59.999Z" },
]);

const sched = (start: string, end: string, source: Schedule["source"] = "dates"): Schedule => ({
  start: day(start),
  end: day(end),
  source,
});

describe("scheduleOf", () => {
  it("spans the start and the due date", () => {
    const s = scheduleOf(task("1", { startDate: new Date("2027-02-01T12:00:00"), dueDate: new Date("2027-02-10T23:59:00") }), quarters);
    expect(s).toEqual({ start: day("2027-02-01"), end: day("2027-02-10"), source: "dates" });
  });

  it("puts a ticket with a single date on that one day", () => {
    expect(scheduleOf(task("1", { dueDate: new Date("2027-02-10T23:59:00") }), quarters)).toEqual({
      start: day("2027-02-10"),
      end: day("2027-02-10"),
      source: "dates",
    });
    expect(scheduleOf(task("1", { startDate: "2027-02-03T09:00:00" }), quarters)?.end).toBe(day("2027-02-03"));
  });

  it("orders the dates when they come reversed", () => {
    const s = scheduleOf(task("1", { startDate: new Date("2027-02-10T12:00:00"), dueDate: new Date("2027-02-01T12:00:00") }), quarters);
    expect(s?.start).toBeLessThan(s!.end);
  });

  it("falls back to the quarter, and to nothing when the quarter is unknown", () => {
    const s = scheduleOf(task("1", { quarter: "2027-Q2" }), quarters);
    expect(s?.source).toBe("quarter");
    expect(s?.end).toBeGreaterThan(s!.start + 80);
    expect(scheduleOf(task("1", { quarter: "2030-Q1" }), quarters)).toBeNull();
    expect(scheduleOf(task("1"), quarters)).toBeNull();
  });

  it("prefers the dates over the quarter", () => {
    expect(scheduleOf(task("1", { quarter: "2027-Q1", dueDate: "2027-02-10T12:00:00" }), quarters)?.source).toBe("dates");
  });
});

describe("findConflicts", () => {
  const edges: RoadmapEdge[] = [{ from: "a", to: "b" }];
  const none = new Map<string, boolean>();

  it("flags a blocked ticket that starts before its blocker ends", () => {
    const schedules = new Map([["a", sched("2027-02-01", "2027-02-20")], ["b", sched("2027-02-10", "2027-02-28")]]);
    expect(findConflicts(edges, schedules, none)).toEqual([
      { blockerId: "a", blockedId: "b", blockerEnd: day("2027-02-20"), blockedStart: day("2027-02-10"), days: 10 },
    ]);
  });

  it("accepts a ticket that starts the day its blocker ends or later", () => {
    const same = new Map([["a", sched("2027-02-01", "2027-02-10")], ["b", sched("2027-02-10", "2027-02-28")]]);
    const later = new Map([["a", sched("2027-02-01", "2027-02-10")], ["b", sched("2027-02-11", "2027-02-28")]]);
    expect(findConflicts(edges, same, none)).toEqual([]);
    expect(findConflicts(edges, later, none)).toEqual([]);
  });

  it("ignores a blocker that is done, and tickets without a place on the timeline", () => {
    const overlap = new Map([["a", sched("2027-02-01", "2027-02-20")], ["b", sched("2027-02-10", "2027-02-28")]]);
    expect(findConflicts(edges, overlap, new Map([["a", true]]))).toEqual([]);
    expect(findConflicts(edges, new Map([["a", sched("2027-02-01", "2027-02-20")]]), none)).toEqual([]);
  });

  it("does not compare two tickets that only share a quarter", () => {
    const q = sched("2027-01-01", "2027-03-31", "quarter");
    expect(findConflicts(edges, new Map([["a", q], ["b", { ...q }]]), none)).toEqual([]);
    const next = sched("2027-04-01", "2027-06-30", "quarter");
    expect(findConflicts(edges, new Map([["a", next], ["b", q]]), none)).toHaveLength(1);
  });

  it("lists the worst first", () => {
    const schedules = new Map([
      ["a", sched("2027-02-01", "2027-02-20")],
      ["b", sched("2027-02-18", "2027-02-28")],
      ["c", sched("2027-02-05", "2027-02-28")],
    ]);
    const found = findConflicts([{ from: "a", to: "b" }, { from: "a", to: "c" }], schedules, none);
    expect(found.map((c) => c.blockedId)).toEqual(["c", "b"]);
  });
});

describe("criticalPath", () => {
  const none = new Map<string, boolean>();

  it("follows the chain that ends last", () => {
    // a -> b -> d ends in March; a -> c ends in February; e -> f is a separate chain that ends in January.
    const schedules = new Map([
      ["a", sched("2027-01-01", "2027-01-10")],
      ["b", sched("2027-01-11", "2027-02-10")],
      ["c", sched("2027-01-11", "2027-02-01")],
      ["d", sched("2027-02-11", "2027-03-15")],
      ["e", sched("2027-01-01", "2027-01-05")],
      ["f", sched("2027-01-06", "2027-01-20")],
    ]);
    const edges: RoadmapEdge[] = [
      { from: "a", to: "b" },
      { from: "a", to: "c" },
      { from: "b", to: "d" },
      { from: "e", to: "f" },
    ];
    const path = criticalPath(edges, schedules, none);
    expect(path?.ids).toEqual(["a", "b", "d"]);
    expect([...path!.edges]).toEqual(["a>b", "b>d"]);
    expect(path?.spanDays).toBe(day("2027-03-15") - day("2027-01-01") + 1);
  });

  it("chooses the blocker that ends last", () => {
    const schedules = new Map([
      ["a", sched("2027-01-01", "2027-01-10")],
      ["b", sched("2027-01-01", "2027-01-25")],
      ["c", sched("2027-02-01", "2027-02-10")],
    ]);
    expect(criticalPath([{ from: "a", to: "c" }, { from: "b", to: "c" }], schedules, none)?.ids).toEqual(["b", "c"]);
  });

  it("skips what is done and returns null without a chain", () => {
    const schedules = new Map([["a", sched("2027-01-01", "2027-01-10")], ["b", sched("2027-01-11", "2027-01-20")]]);
    expect(criticalPath([{ from: "a", to: "b" }], schedules, new Map([["a", true]]))).toBeNull();
    expect(criticalPath([], schedules, none)).toBeNull();
  });

  it("does not loop on a cycle", () => {
    const schedules = new Map([["a", sched("2027-01-01", "2027-01-10")], ["b", sched("2027-01-11", "2027-01-20")]]);
    const path = criticalPath([{ from: "a", to: "b" }, { from: "b", to: "a" }], schedules, none);
    expect(path?.ids.length).toBeLessThanOrEqual(2);
  });
});

describe("chainOf", () => {
  it("finds everything connected through blocks, both ways, and nothing else", () => {
    const edges: RoadmapEdge[] = [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "x", to: "y" }, { from: "a", to: "d" }];
    const chain = chainOf("b", edges);
    expect([...chain.ids].sort()).toEqual(["a", "b", "c"]);
    expect([...chain.edges].sort()).toEqual(["a>b", "b>c"]);
    expect([...chainOf("lonely", edges).ids]).toEqual(["lonely"]);
  });
});

describe("groupTasks", () => {
  const names = new Map([["e1", { title: "Beta", color: "#f00" }], ["e2", { title: "Alpha" }]]);

  it("groups by epic with the tickets without one last", () => {
    const groups = groupTasks([task("1", { epicId: "e1" }), task("2"), task("3", { epicId: "e2" }), task("4", { epicId: "e1" })], "epic", names, "No epic");
    expect(groups.map((g) => [g.title, g.tasks.length])).toEqual([["Alpha", 1], ["Beta", 2], ["No epic", 1]]);
    expect(groups[1].color).toBe("#f00");
  });

  it("puts a ticket of an unknown epic or person with the ones that have none", () => {
    const groups = groupTasks([task("1", { assigneeId: "ghost" }), task("2")], "person", names, "Unassigned");
    expect(groups).toHaveLength(1);
    expect(groups[0].title).toBe("Unassigned");
  });
});

describe("layoutRoadmap", () => {
  const today = day("2027-02-15");

  it("places bars by date and leaves out what has no dates", () => {
    const tasks = [task("a"), task("b"), task("c")];
    const schedules = new Map([["a", sched("2027-02-01", "2027-02-10")], ["b", sched("2027-02-20", "2027-02-20")]]);
    const layout = layoutRoadmap({ groups: [{ id: "none", title: "None", tasks }], schedules, zoom: "month", today });
    const a = layout.bars.get("a")!;
    const b = layout.bars.get("b")!;
    expect(a.width).toBe(10 * 16);
    expect(b.x - a.x).toBe((day("2027-02-20") - day("2027-02-01")) * 16);
    expect(b.cy).toBeGreaterThan(a.cy);
    expect(layout.bars.has("c")).toBe(false);
    expect(layout.unscheduled.map((t) => t.id)).toEqual(["c"]);
    expect(layout.headers).toHaveLength(1);
    expect(layout.todayX).not.toBeNull();
  });

  it("makes a quarter zoom narrower than a month zoom, with a tick for each quarter", () => {
    const schedules = new Map([["a", sched("2027-01-05", "2027-09-10")]]);
    const groups = [{ id: "none", title: "None", tasks: [task("a")] }];
    const month = layoutRoadmap({ groups, schedules, zoom: "month", today });
    const quarter = layoutRoadmap({ groups, schedules, zoom: "quarter", today });
    expect(quarter.width).toBeLessThan(month.width);
    expect(month.ticks.length).toBeGreaterThan(quarter.ticks.length);
    expect(quarter.ticks.every((t) => t.kind === "quarter")).toBe(true);
  });

  it("keeps a one-day bar wide enough to grab", () => {
    const schedules = new Map([["a", sched("2027-02-01", "2027-02-01")]]);
    const layout = layoutRoadmap({ groups: [{ id: "none", title: "None", tasks: [task("a")] }], schedules, zoom: "quarter", today });
    expect(layout.bars.get("a")!.width).toBeGreaterThanOrEqual(8);
  });

  it("stays fast with 200 tickets and 300 relations", () => {
    const tasks = Array.from({ length: 200 }, (_, i) => task(String(i)));
    const schedules = new Map<string, Schedule>();
    tasks.forEach((t, i) => schedules.set(t.id, { start: today + i, end: today + i + 9, source: "dates" }));
    const edges: RoadmapEdge[] = Array.from({ length: 300 }, (_, i) => ({ from: String(i % 199), to: String((i % 199) + 1) }));
    const completed = new Map<string, boolean>();
    const started = performance.now();
    const layout = layoutRoadmap({ groups: [{ id: "none", title: "None", tasks }], schedules, zoom: "month", today });
    const paths = edges.map((e) => edgePath(layout.bars.get(e.from)!, layout.bars.get(e.to)!));
    findConflicts(edges, schedules, completed);
    criticalPath(edges, schedules, completed);
    chainOf("100", edges);
    const elapsed = performance.now() - started;
    expect(paths).toHaveLength(300);
    expect(elapsed).toBeLessThan(250);
  });
});

describe("paths", () => {
  it("rounds the corners of a polyline and keeps its ends", () => {
    const d = roundedPath([[0, 0], [20, 0], [20, 20]], 6);
    expect(d).toBe("M0,0 L14,0 Q20,0 20,6 L20,20");
    expect(roundedPath([[0, 0]], 6)).toBe("");
  });

  it("never rounds more than half of a short segment", () => {
    expect(roundedPath([[0, 0], [4, 0], [4, 40]], 10)).toContain("Q4,0 4,2");
  });

  const bar = (x: number, width: number, cy: number) => ({ id: "x", x, width, cy, schedule: sched("2027-01-01", "2027-01-02") });

  it("runs straight across on the same row", () => {
    expect(edgePath(bar(0, 50, 18), bar(100, 40, 18))).toBe("M50,18 L100,18");
  });

  it("steps down between the bars when the blocked ticket starts later", () => {
    const d = edgePath(bar(0, 50, 18), bar(120, 40, 54));
    expect(d.startsWith("M50,18")).toBe(true);
    expect(d.endsWith("L120,54")).toBe(true);
    expect(d.match(/Q/g)).toHaveLength(2);
  });

  it("goes round through the gap between rows when the blocked ticket starts before the blocker ends", () => {
    const d = edgePath(bar(100, 100, 18), bar(60, 40, 54));
    expect(d.match(/Q/g)).toHaveLength(4);
    expect(d.endsWith("L60,54")).toBe(true);
  });
});
