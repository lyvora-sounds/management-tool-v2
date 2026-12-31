"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useBoardsStore } from "@/store/useBoardsStore";
import { apiFetch } from "@/lib/apiClient";
import { boardFromApi } from "@/lib/api/boards";
import type { ApiWorkspace } from "@/lib/api/types";
import { BoardsStoreInitializerProps } from "./BoardStoreInitializer.types";

const REREAD_AFTER_MS = 30_000;

export function BoardsStoreInitializer({
  boards,
  ownUserId,
}: BoardsStoreInitializerProps) {
  const pathname = usePathname();
  const readAt = useRef(0);

  useEffect(() => {
    readAt.current = Date.now();
    useBoardsStore.getState().setBoards(boards, ownUserId);
  }, [boards, ownUserId]);

  // The layout is read once, so a board someone else created, or access granted since, is asked for again when the
  // person moves to another page or comes back to the tab.
  useEffect(() => {
    const reread = async () => {
      if (document.visibilityState !== "visible" || Date.now() - readAt.current < REREAD_AFTER_MS) return;
      readAt.current = Date.now();
      try {
        const response = await apiFetch("/api/me/workspace", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as ApiWorkspace;
        useBoardsStore.getState().setBoards(
          data.boards.map((board) => ({ ...boardFromApi(board), organization: board.organization })),
          data.userId,
        );
      } catch {
        /* the next visit asks again */
      }
    };
    void reread();
    document.addEventListener("visibilitychange", reread);
    return () => document.removeEventListener("visibilitychange", reread);
  }, [pathname]);

  return null;
}
