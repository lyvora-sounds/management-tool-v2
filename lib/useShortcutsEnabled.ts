"use client";

import { useSyncExternalStore } from "react";
import { readShortcutsEnabled, subscribeShortcuts } from "@/lib/shortcuts";

/** Whether one-letter shortcuts are on (the default). Follows the Settings switch live and across tabs. */
export function useShortcutsEnabled(): boolean {
  return useSyncExternalStore(subscribeShortcuts, readShortcutsEnabled, () => true);
}
