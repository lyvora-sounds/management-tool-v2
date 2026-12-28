"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import type { ClaudeAvailability } from "@/lib/claudeAgent";

/** Whether the person can use Claude on the board (and with whose key); null until it is known or when it cannot be read. */
export function useClaudeAvailability(boardId: string | undefined) {
  const [availability, setAvailability] = useState<ClaudeAvailability | null>(null);
  useEffect(() => {
    if (!boardId) return;
    let cancelled = false;
    apiFetch(`/api/boards/${boardId}/claude-agent`, { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<ClaudeAvailability>) : null))
      .then((data) => {
        if (!cancelled) setAvailability(data);
      })
      .catch(() => {
        if (!cancelled) setAvailability(null);
      });
    return () => {
      cancelled = true;
    };
  }, [boardId]);
  return availability;
}
