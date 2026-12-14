"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, LayoutDashboard, CheckCircle2, Circle, Zap, Shield, Building2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SearchResults } from "./GlobalSearch.types";
import { apiFetch } from "@/lib/apiClient";
import { SearchResultsSkeleton } from "@/components/skeletons";
import { commandMatches, useTicketCommands, type TicketCommand } from "@/store/useTicketCommands";
import { ADMIN_SETTINGS_HREF, adminCommandMatches } from "@/lib/adminAccess";
import { useAdminAccess } from "@/hooks/useAdminAccess";

const DEBOUNCE_MS = 300;

type OrganizationHit = { id: string; name: string; description: string | null };

import { useTranslations } from "next-intl";

export function GlobalSearch() {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({
    boards: [],
    tasks: [],
  });
  const [organizations, setOrganizations] = useState<OrganizationHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // When a ticket is open it offers its own actions (assign to me, move, set priority, copy link...) first.
  const ticket = useTicketCommands((state) => state.ticket);
  const commands: TicketCommand[] = open && ticket ? ticket.commands().filter((c) => commandMatches(c, query)) : [];
  const adminAccess = useAdminAccess(open);
  const adminLabel = t("adminCommand");
  const showAdminCommand = open && adminAccess.showAdmin && adminCommandMatches(query, adminLabel);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Focus input when dialog opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
      setQuery("");
      setResults({ boards: [], tasks: [] });
      setActiveIndex(0);
      // The API's search has no organizations, so the list is read once per opening and matched here.
      apiFetch("/api/organizations")
        .then((response) => (response.ok ? (response.json() as Promise<OrganizationHit[]>) : []))
        .then((data) => setOrganizations(Array.isArray(data) ? data : []))
        .catch(() => setOrganizations([]));
    }
  }, [open]);

  const search = useCallback((q: string) => {
    if (q.length < 2) {
      setResults({ boards: [], tasks: [] });
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch(`/api/search?q=${encodeURIComponent(q)}`)
      .then((r) => (r.ok ? (r.json() as Promise<SearchResults>) : null))
      .then((data) => {
        // An error body is not a list of results: keep what is on screen.
        if (!data) return;
        setResults(data);
        setActiveIndex(0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (value: string) => {
    setQuery(value);
    setActiveIndex(0);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(value), DEBOUNCE_MS);
  };

  const needle = query.trim().toLowerCase();
  const organizationHits =
    needle.length >= 2
      ? organizations.filter((organization) => organization.name.toLowerCase().includes(needle) || (organization.description ?? "").toLowerCase().includes(needle)).slice(0, 5)
      : [];

  // Flatten all items for keyboard nav
  const allItems = [
    ...(showAdminCommand ? [{ type: "admin" as const }] : []),
    ...commands.map((c) => ({ type: "command" as const, item: c })),
    ...organizationHits.map((o) => ({ type: "organization" as const, item: o })),
    ...results.boards.map((b) => ({ type: "board" as const, item: b })),
    ...results.tasks.map((t) => ({ type: "task" as const, item: t })),
  ];

  const navigate = (index: number) => {
    const entry = allItems[index];
    if (!entry) return;
    setOpen(false);
    if (entry.type === "admin") {
      router.push(ADMIN_SETTINGS_HREF);
      return;
    }
    if (entry.type === "command") {
      // After the palette has closed, so focus is back in the ticket when the action runs.
      const run = entry.item.run;
      window.setTimeout(() => void run(), 120);
      return;
    }
    if (entry.type === "organization") {
      router.push("/dashboard/organizations");
      return;
    }
    if (entry.type === "board") {
      router.push(`/board/${entry.item.id}`);
    } else {
      router.push(`/board/${entry.item.list.boardId}?taskId=${entry.item.id}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, allItems.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      navigate(activeIndex);
    }
  };

  const hasResults = organizationHits.length > 0 || results.boards.length > 0 || results.tasks.length > 0 || commands.length > 0 || showAdminCommand;
  let itemCounter = showAdminCommand ? 1 : 0;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 h-9 px-15 rounded-full border border-foreground/10 bg-card text-sm text-foreground shadow-sm hover:border-violet-400/40 hover:bg-muted transition-colors"
      >
        <Search size={14} />
        <span>{t("searchButton")}</span>
        <Kbd className="ml-2 text-xs border rounded px-1 py-0.5 bg-background hidden sm:block">
          ⌘K
        </Kbd>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden gap-0">
          {/* Search input */}
          <div className="flex items-center gap-2 px-3 py-3 border-b">
            <Search size={16} className="text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => handleChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={ticket ? t("searchPlaceholderTicket") : t("searchBoardsAndTasks")}
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          {/* Results */}
          <div className="overflow-y-auto max-h-[60vh] flex flex-col py-1">
            {showAdminCommand && (
              <div className="flex flex-col">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5">{t("adminCommandGroup")}</p>
                <button
                  type="button"
                  data-testid="command-admin"
                  onClick={() => navigate(0)}
                  onMouseEnter={() => setActiveIndex(0)}
                  className={cn(
                    "flex items-center gap-2.5 px-3 py-2 text-left transition-colors",
                    activeIndex === 0 ? "bg-muted" : "hover:bg-muted/50",
                  )}
                >
                  <Shield size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-sm truncate">{adminLabel}</span>
                </button>
              </div>
            )}
            {commands.length > 0 && (
              <div className="flex flex-col">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 truncate">
                  {t("searchActions")} · {ticket?.title}
                </p>
                {commands.map((command) => {
                  const idx = itemCounter++;
                  return (
                    <button
                      key={command.id}
                      onClick={() => navigate(idx)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 text-left transition-colors",
                        activeIndex === idx ? "bg-muted" : "hover:bg-muted/50",
                      )}
                    >
                      <Zap size={14} className="text-muted-foreground shrink-0" />
                      <span className="text-sm truncate">{command.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {loading && <SearchResultsSkeleton count={4} />}

            {!loading && query.length >= 2 && !hasResults && (
              <p className="text-sm text-muted-foreground text-center py-8">
                {t("noResults")} &quot;{query}&quot;
              </p>
            )}

            {!loading && query.length < 2 && commands.length === 0 && !showAdminCommand && (
              <p className="text-sm text-muted-foreground text-center py-8">
                {t("searchBoardsAndTasks")}
              </p>
            )}

            {!loading && organizationHits.length > 0 && (
              <div className="flex flex-col">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5">{t("searchOrganizations")}</p>
                {organizationHits.map((organization) => {
                  const idx = itemCounter++;
                  return (
                    <button
                      key={organization.id}
                      onClick={() => navigate(idx)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={cn("flex items-center gap-2.5 px-3 py-2 text-left transition-colors", activeIndex === idx ? "bg-muted" : "hover:bg-muted/50")}
                    >
                      <Building2 size={14} className="text-muted-foreground shrink-0" />
                      <div className="flex min-w-0 flex-col">
                        <span className="text-sm truncate">{organization.name}</span>
                        {organization.description && <span className="text-xs text-muted-foreground truncate">{organization.description}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {!loading && results.boards.length > 0 && (
              <div className="flex flex-col">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5">
                  {t("searchBoards")}
                </p>
                {results.boards.map((board) => {
                  const idx = itemCounter++;
                  return (
                    <button
                      key={board.id}
                      onClick={() => navigate(idx)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 text-left transition-colors",
                        activeIndex === idx ? "bg-muted" : "hover:bg-muted/50",
                      )}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: board.color ?? "#6366f1" }}
                      />
                      <LayoutDashboard
                        size={14}
                        className="text-muted-foreground shrink-0"
                      />
                      <span className="text-sm truncate">{board.title}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {!loading && results.tasks.length > 0 && (
              <div className="flex flex-col">
                <p className="text-xs font-medium text-muted-foreground px-3 py-1.5 mt-1">
                  {t("searchTasks")}
                </p>
                {results.tasks.map((task) => {
                  const idx = itemCounter++;
                  return (
                    <button
                      key={task.id}
                      onClick={() => navigate(idx)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 text-left transition-colors",
                        activeIndex === idx ? "bg-muted" : "hover:bg-muted/50",
                      )}
                    >
                      {task.completed ? (
                        <CheckCircle2
                          size={14}
                          className="text-primary shrink-0"
                        />
                      ) : (
                        <Circle
                          size={14}
                          className="text-muted-foreground shrink-0"
                        />
                      )}
                      <div className="flex flex-col min-w-0">
                        <span
                          className={cn(
                            "text-sm truncate",
                            task.completed &&
                              "line-through text-muted-foreground",
                          )}
                        >
                          {task.title}
                        </span>
                        <span className="text-xs text-muted-foreground truncate">
                          {task.list.board.title} · {task.list.title}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer hint */}
          {hasResults && (
            <div className="border-t px-3 py-2 flex items-center gap-3 text-xs text-muted-foreground">
              <KbdGroup>
                <Kbd className="border rounded px-1">↑↓</Kbd> {t("searchNavigate")}
                <Kbd className="border rounded px-1">↵</Kbd> {t("searchOpen")}
                <Kbd className="border rounded px-1">Esc</Kbd> {t("searchClose")}
              </KbdGroup>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
