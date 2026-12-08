export type MeetingProvider =
  | "zoom"
  | "google_meet"
  | "teams"
  | "slack"
  | "discord"
  | "other";

export function detectMeetingProvider(url: string): MeetingProvider {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "other";
  }
  if (
    host === "zoom.us" ||
    host.endsWith(".zoom.us") ||
    host === "zoom.gov" ||
    host.endsWith(".zoom.gov")
  ) {
    return "zoom";
  }
  if (host === "meet.google.com") {
    return "google_meet";
  }
  if (host === "teams.microsoft.com" || host === "teams.live.com") {
    return "teams";
  }
  if (host === "app.slack.com" || host === "slack.com" || host.endsWith(".slack.com")) {
    return "slack";
  }
  if (host === "discord.gg" || host === "discord.com" || host === "discordapp.com") {
    return "discord";
  }
  return "other";
}

export function parseHttpUrl(raw: string | null | undefined): URL | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isValidLocation(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed) || /^(?:https?|ftp|javascript|data|vbscript|file):/i.test(trimmed)) {
    return parseHttpUrl(trimmed) !== null;
  }
  return true;
}

export function formatShortLocationUrl(url: URL, maxLength = 42): string {
  const host = url.hostname.replace(/^www\./i, "");
  const hostWithPort = url.port ? `${host}:${url.port}` : host;
  const path = url.pathname === "/" ? "" : url.pathname;
  const display = `${hostWithPort}${path}${url.search}`;
  if (display.length <= maxLength) return display;
  return `${display.slice(0, Math.max(1, maxLength - 1))}…`;
}

export function isValidMeetingUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function meetingProviderLabel(
  provider: MeetingProvider,
  labels?: Partial<Record<MeetingProvider, string>>,
): string {
  const fallback: Record<MeetingProvider, string> = {
    zoom: "Zoom",
    google_meet: "Google Meet",
    teams: "Microsoft Teams",
    slack: "Slack",
    discord: "Discord",
    other: "Meeting link",
  };
  return labels?.[provider] ?? fallback[provider];
}
