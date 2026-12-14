import { describe, expect, it } from "vitest";
import { sliderCeiling } from "@/lib/pnl-simulator/inputRange";

describe("sliderCeiling", () => {
  it("keeps the default range when the value is inside it", () => {
    expect(sliderCeiling(50_000, 100_000)).toBe(100_000);
    expect(sliderCeiling(0, 100_000)).toBe(100_000);
  });

  it("stretches to a round number above a larger value", () => {
    expect(sliderCeiling(900_000, 100_000)).toBe(1_000_000);
    expect(sliderCeiling(2_000_000, 100_000)).toBe(2_500_000);
    expect(sliderCeiling(950_000, 100_000)).toBe(1_000_000);
  });

  it("stretches small-value fields to a sensible round number", () => {
    expect(sliderCeiling(200, 50)).toBe(250);
    expect(sliderCeiling(120, 50)).toBe(150);
  });

  it("honours a hard maximum when the field has one", () => {
    expect(sliderCeiling(80, 100, 100)).toBe(100);
    expect(sliderCeiling(500, 100, 100)).toBe(100);
  });

  it("never returns a range narrower than the value", () => {
    const ceiling = sliderCeiling(1_234, 0);
    expect(ceiling).toBeGreaterThanOrEqual(1_234);
  });
});
