/** Time logged on a ticket: reading what a person types, and writing minutes back the way people say them. Pure, so it is testable. */

export const MAX_WORKLOG_MINUTES = 24 * 60;

/**
 * Minutes from what the person typed: "90", "90m", "1h", "1.5h", "1h30", "1h 30m", "1:30". A bare number is minutes.
 * Null when it is not a time or is outside 1 minute to 24 hours.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/\s+/g, "");
  if (!text) return null;
  let minutes: number | null = null;
  let match: RegExpMatchArray | null;
  if ((match = text.match(/^(\d{1,2}):([0-5]\d)$/))) {
    minutes = Number(match[1]) * 60 + Number(match[2]);
  } else if ((match = text.match(/^(\d+(?:[.,]\d+)?)h(?:([0-5]?\d)m?)?$/))) {
    minutes = Math.round(Number(match[1].replace(",", ".")) * 60) + (match[2] ? Number(match[2]) : 0);
  } else if ((match = text.match(/^(\d+)m(?:in)?$/)) || (match = text.match(/^(\d+)$/))) {
    minutes = Number(match[1]);
  }
  if (minutes === null || !Number.isInteger(minutes) || minutes < 1 || minutes > MAX_WORKLOG_MINUTES) return null;
  return minutes;
}

/** "1h 30m", "45m", "2h": the two units people read, with nothing for an empty part. */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/** Today as `YYYY-MM-DD` on the person's own clock (what the day field starts with). */
export function localDay(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
