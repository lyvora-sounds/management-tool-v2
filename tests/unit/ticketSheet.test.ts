import { describe, expect, it } from "vitest";
import { settleSheet, stepHeight } from "@/lib/ticketSheet";

const VIEW = 800;

describe("stepHeight", () => {
  it("moves one height and stops at the ends", () => {
    expect(stepHeight("half", 1)).toBe("full");
    expect(stepHeight("half", -1)).toBe("peek");
    expect(stepHeight("full", 1)).toBe("full");
    expect(stepHeight("peek", -1)).toBe("peek");
  });
});

describe("settleSheet", () => {
  it("snaps a slow drag to the nearest height", () => {
    // half is 65% of 800 = 520 px; pulling up by 200 px asks for 85%: nearest is full
    expect(settleSheet("half", -200, 0.1, VIEW)).toBe("full");
    // pulling down by 150 px asks for 46%: nearest is peek (40%)
    expect(settleSheet("half", 150, 0.1, VIEW)).toBe("peek");
    // a small move comes back to where it was
    expect(settleSheet("half", -20, 0.05, VIEW)).toBe("half");
  });

  it("moves one height on a flick, however short the distance", () => {
    expect(settleSheet("half", -30, -0.9, VIEW)).toBe("full");
    expect(settleSheet("full", 30, 0.9, VIEW)).toBe("half");
  });

  it("closes when the lowest height is dragged far down, or flicked down", () => {
    expect(settleSheet("peek", 200, 0.1, VIEW)).toBe("close");
    expect(settleSheet("peek", 20, 0.9, VIEW)).toBe("close");
  });

  it("does not close from a higher height by a gentle drag", () => {
    expect(settleSheet("half", 60, 0.1, VIEW)).toBe("half");
    expect(settleSheet("full", 100, 0.1, VIEW)).toBe("full");
    expect(settleSheet("full", 250, 0.1, VIEW)).toBe("half");
  });

  it("does not close the lowest height by a small drag down", () => {
    expect(settleSheet("peek", 30, 0.05, VIEW)).toBe("peek");
  });

  it("keeps the height when the screen size is unknown", () => {
    expect(settleSheet("half", 500, 1, 0)).toBe("half");
  });
});
