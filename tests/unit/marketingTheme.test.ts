import { describe, expect, it } from "vitest";
import { resolveDark } from "@/lib/marketingTheme";

describe("resolveDark (day or night on the public pages)", () => {
  it("follows the system when no choice was made", () => {
    expect(resolveDark("system", true)).toBe(true);
    expect(resolveDark("system", false)).toBe(false);
  });

  it("an explicit choice beats the system", () => {
    expect(resolveDark("dark", false)).toBe(true);
    expect(resolveDark("light", true)).toBe(false);
  });
});
