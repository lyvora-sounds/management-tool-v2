"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/apiClient";
import { listsFromApi } from "@/lib/api/boardView";
import type { ApiBoardLink, ApiBoardView } from "@/lib/api/types";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";
import { BoardHeader } from "../BoardHeader/BoardHeader";
import { BoardContent } from "../BoardContent/BoardContent";
import type { BoardUser, ListWithTasks } from "../TaskCard/TaskCard.types";

export type BoardFrameView = {
  title: string;
  isOwner: boolean;
  canManage: boolean;
  canEdit: boolean;
  links: ApiBoardLink[];
  /** Board setting, before the viewer's edit right is applied. */
  memberCanAssign: boolean;
  boardKey: string;
  keyLocked: boolean;
  lists: ListWithTasks[];
  people: BoardUser[];
};

function fromApi(data: ApiBoardView): BoardFrameView {
  return {
    title: data.board.title,
    isOwner: data.isOwner,
    canManage: data.canManage,
    canEdit: data.canEdit,
    links: data.board.links ?? [],
    memberCanAssign: data.board.memberCanAssign,
    boardKey: data.board.key,
    keyLocked: data.board.nextTicketNumber > 1,
    lists: listsFromApi(data),
    people: data.people,
  };
}

/**
 * The server render is the signed-in admin (the board token is not a cookie).
 * Once a board session is active, refetch the view with the header so the
 * board shows the member's role.
 */
export function BoardImpersonationFrame({
  boardId,
  initial,
}: {
  boardId: string;
  initial: BoardFrameView;
}) {
  const t = useTranslations("impersonation");
  const session = useBoardImpersonation();
  const scopedHere = session?.board.id === boardId;
  const [loadedToken, setLoadedToken] = useState<string | null>(null);
  const [view, setView] = useState<BoardFrameView | null>(null);
  const ready = scopedHere && loadedToken === session?.sessionToken && view !== null;

  useEffect(() => {
    if (!scopedHere || !session) return;
    const token = session.sessionToken;
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch(`/api/boards/${boardId}/view`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as ApiBoardView;
        if (cancelled) return;
        setView(fromApi(data));
        setLoadedToken(token);
      } catch {
        /* revocation clears the session; the runtime sends them home */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [scopedHere, boardId, session]);

  if (scopedHere && !ready) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground" data-testid="board-impersonation-loading">
        <Loader2 className="animate-spin" size={16} aria-hidden />
        {t("boardLoading")}
      </div>
    );
  }

  const shown = ready && view ? view : initial;
  return (
    <>
      <BoardHeader
        boardId={boardId}
        title={shown.title}
        isOwner={shown.isOwner}
        canManage={shown.canManage}
        canEdit={shown.canEdit}
        initialLinks={shown.links}
        memberCanAssign={shown.memberCanAssign}
        boardKey={shown.boardKey}
        keyLocked={shown.keyLocked}
      />
      <BoardContent
        lists={shown.lists}
        boardId={boardId}
        boardKey={shown.boardKey}
        canManage={shown.canManage}
        canEdit={shown.canEdit}
        boardUsers={shown.people}
        memberCanAssign={shown.canEdit && shown.memberCanAssign}
      />
    </>
  );
}
