import { describe, expect, it } from "vitest";
import { formatMinutes, localDay, parseDuration } from "@/lib/worklogs";

describe("parseDuration", () => {
  it.each([
    ["90", 90], ["90m", 90], ["45 min", 45], ["1h", 60], ["1.5h", 90], ["1,5h", 90], ["1h30", 90], ["1h 30m", 90], ["2H", 120], ["1:30", 90], ["24h", 1440],
  ])("reads %s as %i minutes", (input, minutes) => expect(parseDuration(input)).toBe(minutes));

  it.each(["", "  ", "abc", "0", "0m", "25h", "1441", "-5", "1h99", "1:75", "1.5.5h"])("refuses %j", (input) => expect(parseDuration(input)).toBeNull());
});

describe("formatMinutes", () => {
  it.each([[5, "5m"], [60, "1h"], [90, "1h 30m"], [1440, "24h"], [125, "2h 5m"]])("writes %i as %s", (minutes, text) => expect(formatMinutes(minutes)).toBe(text));
});

describe("localDay", () => {
  it("pads the month and the day", () => expect(localDay(new Date(2026, 0, 5))).toBe("2026-01-05"));
});
