import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";

/** The person's choices about Kiki's summary card, kept on this device. Absent means on and not dismissed. */
export const SUMMARY_OFF_KEY = "kiki.summary.off";
export const SUMMARY_DISMISSED_KEY = "kiki.summary.dismissed";
export const SUMMARY_EVENT = "kiki:summary-changed";

/** More dismissed tickets than this and the oldest come back: the list must not grow without end. */
const MAX_DISMISSED = 200;

// Without functional storage a choice lasts until the page is reloaded.
let memoryOff: boolean | null = null;
let memoryDismissed: string[] | null = null;

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string | null): void {
  try {
    if (!isFunctionalStorageAllowed()) return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // No storage: the choice lasts until the page is reloaded.
  }
}

function notify(): void {
  window.dispatchEvent(new Event(SUMMARY_EVENT));
}

export function readSummaryEnabled(): boolean {
  return memoryOff !== null ? !memoryOff : readStored(SUMMARY_OFF_KEY) !== "1";
}

export function writeSummaryEnabled(enabled: boolean): void {
  memoryOff = !enabled;
  writeStored(SUMMARY_OFF_KEY, enabled ? null : "1");
  notify();
}

function readDismissedList(): string[] {
  if (memoryDismissed) return memoryDismissed;
  try {
    const parsed: unknown = JSON.parse(readStored(SUMMARY_DISMISSED_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function isSummaryDismissed(taskId: string): boolean {
  return readDismissedList().includes(taskId);
}

export function dismissSummary(taskId: string): void {
  const next = [...readDismissedList().filter((id) => id !== taskId), taskId].slice(-MAX_DISMISSED);
  memoryDismissed = next;
  writeStored(SUMMARY_DISMISSED_KEY, JSON.stringify(next));
  notify();
}

export function subscribeSummary(onChange: () => void): () => void {
  window.addEventListener(SUMMARY_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SUMMARY_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Test hook: forgets what this page remembered in memory. */
export function resetSummaryMemory(): void {
  memoryOff = null;
  memoryDismissed = null;
}
