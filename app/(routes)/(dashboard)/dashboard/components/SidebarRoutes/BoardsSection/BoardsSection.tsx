"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Kanban, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBoardsStore } from "@/store/useBoardsStore";
import { useBoardImpersonation } from "@/hooks/useBoardImpersonation";
import { apiFetch } from "@/lib/apiClient";
import { FAVORITES_CHANGED_EVENT } from "@/lib/boardLibrary";

export function BoardsSection() {
  const t = useTranslations("sidebar");
  const [open, setOpen] = useState(true);
  const pathname = usePathname();
  const session = useBoardImpersonation();
  const stored = useBoardsStore((s) => s.boards);
  const boards = session ? stored.filter((board) => board.id === session.board.id) : stored;
  // The starred boards sit on top; the list is read again when a star changes in the Library.
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    const read = () => {
      apiFetch("/api/boards/library?tab=favorites")
        .then(async (response) => (response.ok ? ((await response.json()) as { id: string }[]) : []))
        .then((list) => {
          if (!cancelled) setFavoriteIds(list.map((board) => board.id));
        })
        .catch(() => {});
    };
    read();
    window.addEventListener(FAVORITES_CHANGED_EVENT, read);
    return () => {
      cancelled = true;
      window.removeEventListener(FAVORITES_CHANGED_EVENT, read);
    };
  }, []);
  const favorites = favoriteIds.flatMap((id) => boards.filter((board) => board.id === id));
  const groupedBoards = boards.reduce<Record<string, { id: string; name: string; boards: typeof boards }>>((groups, board) => {
    const id = board.organization?.id ?? "unassigned";
    groups[id] ??= { id, name: board.organization?.name ?? t("unassignedOrganization"), boards: [] };
    groups[id].boards.push(board);
    return groups;
  }, {});

  const renderBoard = (board: (typeof boards)[0]) => {
    const isActive = pathname === `/board/${board.id}`;
    return (
      <Link
        key={board.id}
        href={`/board/${board.id}`}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors truncate",
          isActive ? "bg-violet-500/10 font-medium text-violet-700 dark:text-violet-300" : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: board.color ?? "#94a3b8" }}
        />
        <span className="truncate">{board.title}</span>
      </Link>
    );
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "flex items-center rounded-xl text-sm font-medium transition-colors",
          pathname === "/dashboard/boards"
            ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <Link
          href="/dashboard/boards"
          title={t("boards")}
          aria-label={t("boards")}
          className="flex h-10 flex-1 items-center gap-3 overflow-hidden whitespace-nowrap px-[9px]"
        >
          <Kanban size={18} className="shrink-0" />
          <span className="transition-opacity duration-150 group-data-[collapsible=icon]:opacity-0">{t("boards")}</span>
        </Link>
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label={t("boards")} className="cursor-pointer py-2 pr-3 text-muted-foreground group-data-[collapsible=icon]:hidden"
        >
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
      </div>

      {open && (
        <div className="flex flex-col gap-0.5 pl-4 group-data-[collapsible=icon]:hidden">
          {boards.length === 0 && (
            <p className="text-xs text-muted-foreground px-3 py-1">
              {t("noBoardsYet")}
            </p>
          )}

          {favorites.length > 0 && (
            <div className="pt-1">
              <p className="px-3 pb-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">{t("favorites")}</p>
              {favorites.map(renderBoard)}
            </div>
          )}

          {Object.values(groupedBoards).map((group) => (
            <div key={group.id} className="pt-1">
              <Link href="/dashboard/organizations" className="block truncate px-3 pb-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 hover:text-foreground" title={group.name}>{group.name}</Link>
              {group.boards.map(renderBoard)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
