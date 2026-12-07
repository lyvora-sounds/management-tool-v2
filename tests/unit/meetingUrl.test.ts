import { describe, expect, it } from "vitest";
import {
  detectMeetingProvider,
  isValidMeetingUrl,
  meetingProviderLabel,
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
