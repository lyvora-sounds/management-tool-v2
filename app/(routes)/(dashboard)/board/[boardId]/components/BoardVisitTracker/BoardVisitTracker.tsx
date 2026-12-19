"use client";

import { useEffect } from "react";
import { apiFetch } from "@/lib/apiClient";
import { isFunctionalStorageAllowed } from "@/lib/cookieConsent";

const STORAGE_KEY = "recent_boards";
const MAX = 4;

export function BoardVisitTracker({ boardId }: { boardId: string }) {
  useEffect(() => {
    // The Library's Recent tab: the account remembers it, so it follows the person to another device. The browser copy
    // below is the fallback while the API cannot be reached.
    void apiFetch(`/api/boards/${boardId}/visit`, { method: "POST" }).catch(() => {});
  }, [boardId]);

  useEffect(() => {
    if (!isFunctionalStorageAllowed()) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const ids: string[] = raw ? JSON.parse(raw) : [];
      const next = [boardId, ...ids.filter((id) => id !== boardId)].slice(0, MAX);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // localStorage no disponible (SSR, incógnito estricto, etc.)
    }
  }, [boardId]);

  return null;
}
