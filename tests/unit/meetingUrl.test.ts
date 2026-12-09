import { describe, expect, it } from "vitest";
import {
  detectMeetingProvider,
  formatShortLocationUrl,
  isValidLocation,
  isValidMeetingUrl,
  meetingProviderLabel,
  parseHttpUrl,
} from "@/lib/calendar/meetingUrl";

describe("detectMeetingProvider", () => {
  it("identifies Zoom, Google Meet, Microsoft Teams, Slack, and Discord links", () => {
    expect(detectMeetingProvider("https://zoom.us/j/123456")).toBe("zoom");
    expect(detectMeetingProvider("https://company.zoom.us/j/987")).toBe("zoom");
    expect(detectMeetingProvider("https://meet.google.com/abc-defg-hij")).toBe("google_meet");
    expect(detectMeetingProvider("https://teams.microsoft.com/l/meetup-join/19%3a")).toBe("teams");
    expect(detectMeetingProvider("https://teams.live.com/meet/93000")).toBe("teams");
    expect(detectMeetingProvider("https://app.slack.com/huddle/T1/C1")).toBe("slack");
    expect(detectMeetingProvider("https://team.slack.com/archives/C1")).toBe("slack");
    expect(detectMeetingProvider("https://discord.gg/abc123")).toBe("discord");
    expect(detectMeetingProvider("https://discord.com/channels/1/2")).toBe("discord");
  });

  it("falls back to other for unknown hosts or invalid URLs", () => {
    expect(detectMeetingProvider("https://whereby.com/room")).toBe("other");
    expect(detectMeetingProvider("not a url")).toBe("other");
  });
});

describe("isValidMeetingUrl", () => {
  it("allows empty strings and valid https URLs up to 2048 chars", () => {
    expect(isValidMeetingUrl("")).toBe(true);
    expect(isValidMeetingUrl("   ")).toBe(true);
    expect(isValidMeetingUrl("https://meet.google.com/abc-defg-hij")).toBe(true);
  });

  it("rejects non-https protocols, invalid URLs, and oversized URLs", () => {
    expect(isValidMeetingUrl("http://zoom.us/j/123")).toBe(false);
    expect(isValidMeetingUrl("javascript:alert(1)")).toBe(false);
    expect(isValidMeetingUrl("zoom.us/j/123")).toBe(false);
    expect(isValidMeetingUrl(`https://zoom.us/${"a".repeat(2040)}`)).toBe(false);
  });
});

describe("meetingProviderLabel", () => {
  it("returns readable labels and respects overrides", () => {
    expect(meetingProviderLabel("zoom")).toBe("Zoom");
    expect(meetingProviderLabel("google_meet")).toBe("Google Meet");
    expect(meetingProviderLabel("teams")).toBe("Microsoft Teams");
    expect(meetingProviderLabel("slack")).toBe("Slack");
    expect(meetingProviderLabel("discord")).toBe("Discord");
    expect(meetingProviderLabel("other")).toBe("Meeting link");
    expect(meetingProviderLabel("other", { other: "Enlace" })).toBe("Enlace");
  });
});

describe("location URL helpers", () => {
  it("parses http and https URLs and ignores plain text or unsafe schemes", () => {
    expect(parseHttpUrl("https://www.google.com/maps?q=HQ")?.hostname).toBe("www.google.com");
    expect(parseHttpUrl("http://localhost:3000/room")?.port).toBe("3000");
    expect(parseHttpUrl("Conference Room 4B")).toBeNull();
    expect(parseHttpUrl("javascript:alert(1)")).toBeNull();
    expect(parseHttpUrl("   ")).toBeNull();
  });

  it("validates plain text and http(s) URLs while rejecting malformed or unsafe schemes", () => {
    expect(isValidLocation("")).toBe(true);
    expect(isValidLocation("Building 3, 10:30 AM")).toBe(true);
    expect(isValidLocation("https://maps.google.com/?q=Office")).toBe(true);
    expect(isValidLocation("http://localhost:3000/room")).toBe(true);
    expect(isValidLocation("https://")).toBe(false);
    expect(isValidLocation("ftp://files.example.com")).toBe(false);
    expect(isValidLocation("javascript:alert(1)")).toBe(false);
    expect(isValidLocation("a".repeat(501))).toBe(false);
  });

  it("shortens URLs cleanly for display", () => {
    const short = parseHttpUrl("https://www.google.com/")!;
    expect(formatShortLocationUrl(short)).toBe("google.com");

    const long = parseHttpUrl("https://www.example.com/rooms/executive-suite/building-a?floor=12&wing=north")!;
    const formatted = formatShortLocationUrl(long, 32);
    expect(formatted.endsWith("…")).toBe(true);
    expect(formatted.length).toBe(32);
  });
});
