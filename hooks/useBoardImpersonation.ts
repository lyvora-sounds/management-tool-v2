"use client";

import { useSyncExternalStore } from "react";
import {
  getBoardImpersonationServerSnapshot,
  getBoardImpersonationSnapshot,
  subscribeBoardImpersonation,
} from "@/lib/boardImpersonation";

/** The board-impersonation session, or null. Null during server render. */
export function useBoardImpersonation() {
  return useSyncExternalStore(
    subscribeBoardImpersonation,
    getBoardImpersonationSnapshot,
    getBoardImpersonationServerSnapshot,
  );
}
