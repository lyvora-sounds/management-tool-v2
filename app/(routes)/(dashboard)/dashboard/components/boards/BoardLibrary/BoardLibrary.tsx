"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, FolderKanban, Lock, Search, Star, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/apiClient";
import {
  FAVORITES_CHANGED_EVENT,
  groupByOrganization,
  isLibraryTab,
  LIBRARY_TABS,
  toCards,
  type LibraryBoard,
  type LibraryCard,
  type LibraryTab,
} from "@/lib/boardLibrary";
import { cn } from "@/lib/utils";
import { BoardCard } from "../BoardList/BoardCard";
import type { BoardWithStats } from "../BoardList/BoardCard/BoardCard.types";

const ICONS = { collections: FolderKanban, recent: Clock, favorites: Star, shared: Users, private: Lock } as const;
const TAB_LABEL = { collections: "tabCollections", recent: "tabRecent", favorites: "tabFavorites", shared: "tabShared", private: "tabPrivate" } as const;
const EMPTY = { collections: "emptyOwn", recent: "emptyRecent", favorites: "emptyFavorites", shared: "emptySharedTab", private: "emptyPrivate" } as const;

/**
 * The boards page as a Library: a tab for each way of looking for a board, a search, and a star on every card. What each
 * tab lists is the API's answer; the counts on the cards come from the server's read of the boards.
 */
export function BoardLibrary({ stats }: { stats: BoardWithStats[] }) {
  const t = useTranslations("boards");
  const [tab, setTab] = useState<LibraryTab>("collections");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [answer, setAnswer] = useState<{ key: string; boards: LibraryBoard[] | null } | null>(null);
  const [reload, setReload] = useState(0);
  const tabRefs = useRef<Partial<Record<LibraryTab, HTMLButtonElement | null>>>({});
  const key = `${tab}|${search}|${reload}`;

  // The address keeps the tab, so a reload or a shared link lands on it.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tab");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isLibraryTab(wanted)) setTab(wanted);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ tab });
    if (search) params.set("q", search);
    apiFetch(`/api/boards/library?${params}`)
      .then(async (response) => (response.ok ? ((await response.json()) as LibraryBoard[]) : null))
      .catch(() => null)
      .then((boards) => {
        if (!cancelled) setAnswer({ key, boards });
      });
    return () => {
      cancelled = true;
    };
  }, [tab, search, key]);

  const loading = answer?.key !== key;
  // While the next answer is on its way the last one stays, so switching tabs or typing does not flash an empty page.
  const cards = useMemo(() => toCards(answer?.boards ?? [], stats), [answer, stats]);
  const failed = !loading && answer !== null && answer.boards === null;

  const select = (next: LibraryTab) => {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };

  const onTabKey = (event: React.KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = LIBRARY_TABS[(LIBRARY_TABS.indexOf(tab) + step + LIBRARY_TABS.length) % LIBRARY_TABS.length]!;
    select(next);
    tabRefs.current[next]?.focus();
  };

  const setStar = useCallback((id: string, favorite: boolean) => {
    setAnswer((current) => (current?.boards ? { ...current, boards: current.boards.map((board) => (board.id === id ? { ...board, favorite } : board)) } : current));
  }, []);

  const toggleFavorite = async (id: string, favorite: boolean) => {
    setStar(id, favorite);
    try {
      const response = await apiFetch(`/api/boards/${id}/favorite`, { method: favorite ? "PUT" : "DELETE" });
      if (!response.ok) throw new Error("favorite");
      window.dispatchEvent(new CustomEvent(FAVORITES_CHANGED_EVENT));
      // In Favorites, a board that lost its star leaves the list.
      if (tab === "favorites") setReload((n) => n + 1);
    } catch {
      setStar(id, !favorite);
      toast.error(t("favoriteError"));
    }
  };

  const drop = (id: string) => {
    setAnswer((current) => (current?.boards ? { ...current, boards: current.boards.filter((board) => board.id !== id) } : current));
  };

  const grid = (list: LibraryCard[]) => (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {list.map((card) => (
        <BoardCard key={card.id} board={card} favorite={card.favorite} isPrivate={card.isPrivate} onToggleFavorite={(id, favorite) => void toggleFavorite(id, favorite)} onDeleted={drop} />
      ))}
    </div>
  );

  const Icon = ICONS[tab];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label={t("libraryTabs")} onKeyDown={onTabKey} className="flex gap-1 overflow-x-auto">
          {LIBRARY_TABS.map((id) => {
            const TabIcon = ICONS[id];
            return (
              <button
                key={id}
                ref={(element) => {
                  tabRefs.current[id] = element;
                }}
                type="button"
                role="tab"
                aria-selected={tab === id}
                tabIndex={tab === id ? 0 : -1}
                onClick={() => select(id)}
                className={cn(
                  "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:h-11",
                  tab === id && "bg-violet-500/10 text-violet-700 dark:text-violet-300",
                )}
              >
                <TabIcon size={15} aria-hidden />
                {t(TAB_LABEL[id])}
              </button>
            );
          })}
        </div>
        <div className="relative sm:w-64">
          <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchBoards")} aria-label={t("searchBoards")} className="h-9 pl-9 pointer-coarse:h-11" />
        </div>
      </div>

      <div role="tabpanel" aria-busy={loading} className={cn("flex flex-col gap-10 transition-opacity", loading && answer && "opacity-60")}>
        {failed ? (
          <>
            <p role="alert" className="text-sm text-muted-foreground">{t("libraryError")}</p>
            {/* The server's list is still here: the boards stay reachable while the Library cannot be read. */}
            {grid(stats.map((row) => ({ ...row, favorite: false, isPrivate: false, organization: { id: "", name: "" } })))}
          </>
        ) : !answer ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("libraryLoading")}</p>
        ) : cards.length === 0 && !loading ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-foreground/15 p-10 text-center">
            <span className="grid size-11 place-items-center rounded-xl border border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300">
              <Icon size={20} aria-hidden />
            </span>
            <p className="text-sm text-muted-foreground">{search ? t("noResults", { query: search }) : t(EMPTY[tab])}</p>
          </div>
        ) : tab === "collections" ? (
          groupByOrganization(cards).map((group) => (
            <section key={group.id} className="flex flex-col gap-4">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-xl font-bold tracking-tight">{group.name}</h2>
                <span className="text-sm tabular-nums text-muted-foreground">{group.boards.length}</span>
              </div>
              {grid(group.boards)}
            </section>
          ))
        ) : (
          grid(cards)
        )}
      </div>
    </div>
  );
}
