"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, AtSign, Check, MessageSquare, Send, Sparkles, Trash2, Undo2, Bot } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es, enUS } from "date-fns/locale";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { FormattedLogMessage } from "@/components/Shared/FormattedLogMessage";
import type { ApiActivityLog } from "@/lib/api/types";
import { buildStream, formatTimeInState, mergeHistoryPage, STREAM_FILTERS, type StreamFilter } from "@/lib/ticketActivityStream";
import { TYPE_ICON } from "../BoardActivity/BoardActivity.constants";
import { mentionHandle } from "@/lib/mentions";
import { CommentItem, TaskCommentsProps } from "./TaskComments.types";
import { ASK_KIKI_EVENT } from "./TaskComments.constants";
import { CommentsSkeleton } from "@/components/skeletons";
import { useBoardAccess } from "../BoardAccess";
import { TaskWorklogs } from "./TaskWorklogs";
import { ClaudeEntry, ClaudeText } from "./ClaudeEntry";
import { announceClaudeRun, centsToDollars, isClaudeBot, mentionsClaude, runTurns, withoutReports } from "@/lib/claudeAgent";
import { useClaudeAvailability } from "@/hooks/useClaudeAvailability";
import { useClaudeRuns } from "@/hooks/useClaudeRuns";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { FieldGroupInfoHint } from "../FieldGroupInfoHint/FieldGroupInfoHint";
import { apiFetch } from "@/lib/apiClient";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Candidate = { key: string; handle: string; agent?: boolean; claude?: boolean };

/** One move of the ticket between lists, as `GET /v1/tasks/:id/state-history` gives it. */
type Transition = {
  id: string;
  fromListTitle: string | null;
  toListTitle: string;
  movedByName: string | null;
  durationMs: number | null;
  transitionedAt: string;
};

// Kiki lleva su propio color (violeta) para que se distinga de las personas aunque el acento del usuario
// sea gris. Es independiente del acento y del estilo de la interfaz.
const KIKI_UI = {
  avatar: "bg-violet-500 text-white shadow-sm shadow-violet-500/30",
  name: "text-violet-700 dark:text-violet-300",
  badge: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  bubble: "border-violet-500/30 bg-violet-500/8 dark:bg-violet-500/12",
  action: "bg-violet-600 text-white hover:bg-violet-700",
  mention: "text-violet-600 dark:text-violet-300",
  soft: "text-violet-600 dark:text-violet-300",
} as const;

const MENTION_TOKEN = /(^|\s)@([^\n@]{0,30})$/;
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

/** Kiki is the one agent that is always there; any other agent (someone's own Claude) is shown with its own name. */
const isKikiUser = (user: { name: string | null; isAgent?: boolean }) => Boolean(user.isAgent) && (user.name ?? "Kiki") === "Kiki";

function Avatar({ name, agent, kiki = true, claude = false }: { name: string; agent?: boolean; kiki?: boolean; claude?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
        claude ? "bg-[#D97757] text-white" : agent ? KIKI_UI.avatar : "bg-muted text-muted-foreground",
      )}
    >
      {claude ? <ClaudeLogo size={14} /> : agent ? kiki ? <Sparkles size={13} /> : <Bot size={13} /> : initials(name)}
    </span>
  );
}

// Pinta las menciones («@Kiki», «@Nombre») resaltadas dentro del texto del comentario.
function CommentText({ content, handles }: { content: string; handles: string[] }) {
  const pattern = useMemo(() => {
    if (!handles.length) return null;
    const ordered = [...handles].sort((a, b) => b.length - a.length).map(escapeRegExp);
    return new RegExp(`(^|[\\s(])(@(?:${ordered.join("|")}))(?![\\p{L}\\p{N}_])`, "giu");
  }, [handles]);
  if (!pattern) return <>{content}</>;
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of content.matchAll(pattern)) {
    const start = (match.index ?? 0) + match[1].length;
    parts.push(content.slice(last, start));
    parts.push(
      <span key={start} className={cn("font-medium", match[2].toLowerCase() === "@kiki" ? KIKI_UI.mention : match[2].toLowerCase() === "@claude" ? "text-[#B95C3C] dark:text-[#E8956F]" : "text-primary")}>
        {match[2]}
      </span>,
    );
    last = start + match[2].length;
  }
  parts.push(content.slice(last));
  return <>{parts}</>;
}

export function TaskComments({ taskId, boardId, members = [], onCountChange, ownUserId, canManage = false }: TaskCommentsProps) {
  const { canEdit } = useBoardAccess();
  const t = useTranslations("task");
  const tClaude = useTranslations("claude");
  const locale = useLocale();
  const dateFnsLocale = locale === "es" ? es : enUS;
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [value, setValue] = useState("");
  const [caret, setCaret] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pickerDismissed, setPickerDismissed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true); // true = loading until first fetch completes
  // Número de comentarios de Kiki cuando lo mencionamos: mientras no aparezca uno nuevo, está trabajando.
  const [waitingFrom, setWaitingFrom] = useState<number | null>(null);
  // The history of the ticket joins the comments in one stream; the person can narrow it to one of the two.
  const [history, setHistory] = useState<ApiActivityLog[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [view, setView] = useState<StreamFilter | "worklogs">("all");
  // Worklogs are their own panel; the stream behind them reads as All.
  const filter: StreamFilter = view === "worklogs" ? "all" : view;
  const setFilter = setView;
  // Only fetched when the person opens the Transitions view.
  const [transitions, setTransitions] = useState<Transition[] | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const claude = useClaudeAvailability(boardId);
  const claudeReady = claude?.available === true;
  const candidates = useMemo<Candidate[]>(
    () => [
      { key: "kiki", handle: "Kiki", agent: true },
      ...(claudeReady ? [{ key: "claude", handle: "Claude", agent: true, claude: true }] : []),
      ...members.map((member) => ({ key: member.id, handle: mentionHandle(member) })),
    ],
    [members, claudeReady],
  );
  // Claude stays highlighted in old comments even where it can no longer be used.
  const handles = useMemo(() => [...new Set([...candidates.map((c) => c.handle), "Claude"])], [candidates]);

  // Mención en curso: texto tras la última «@» antes del cursor.
  const token = useMemo(() => {
    const match = MENTION_TOKEN.exec(value.slice(0, caret));
    return match ? { query: match[2], start: caret - match[2].length - 1 } : null;
  }, [value, caret]);
  const suggestions = useMemo(() => {
    if (!token || pickerDismissed) return [];
    const query = token.query.toLowerCase();
    return candidates
      .filter((c) => c.handle.toLowerCase().includes(query))
      .sort((a, b) => Number(b.handle.toLowerCase().startsWith(query)) - Number(a.handle.toLowerCase().startsWith(query)))
      .slice(0, 6);
  }, [token, candidates, pickerDismissed]);
  const pickerOpen = canEdit && suggestions.length > 0;
  const selected = Math.min(activeIndex, Math.max(suggestions.length - 1, 0));

  useEffect(() => {
    apiFetch(`/api/tasks/${taskId}/comments`)
      .then((r) => r.json())
      .then((data) => {
        setComments(Array.isArray(data) ? data : []);
        setFetching(false);
      })
      .catch(() => setFetching(false));
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/tasks/${taskId}/activity?limit=50`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { entries?: ApiActivityLog[]; nextCursor?: string | null } | null) => {
        if (cancelled || !data || !Array.isArray(data.entries)) return;
        setHistory(data.entries);
        setNextCursor(data.nextCursor ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  const loadEarlier = async () => {
    if (!nextCursor || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const res = await apiFetch(`/api/tasks/${taskId}/activity?limit=50&before=${encodeURIComponent(nextCursor)}`);
      const data = res.ok ? ((await res.json()) as { entries?: ApiActivityLog[]; nextCursor?: string | null }) : null;
      if (data && Array.isArray(data.entries)) {
        setHistory((current) => mergeHistoryPage(current, data.entries ?? []));
        setNextCursor(data.nextCursor ?? null);
      }
    } finally {
      setLoadingEarlier(false);
    }
  };

  useEffect(() => {
    if (filter !== "transitions" || transitions !== null) return;
    let cancelled = false;
    apiFetch(`/api/tasks/${taskId}/state-history`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { transitions?: Transition[] } | null) => {
        if (!cancelled) setTransitions(data && Array.isArray(data.transitions) ? data.transitions : []);
      })
      .catch(() => {
        if (!cancelled) setTransitions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [filter, transitions, taskId]);

  const refresh = async () => {
    const data = await apiFetch(`/api/tasks/${taskId}/comments`).then((r) => r.json()).catch(() => null);
    if (Array.isArray(data)) setComments(data);
  };

  const { runs, active: activeRun, reload: reloadRuns } = useClaudeRuns(taskId, Boolean(boardId), () => void refresh());
  const turns = useMemo(() => runs.flatMap(runTurns), [runs]);
  // The code belongs to the ticket's branch, which every run shares: it is shown once, with the newest answer.
  const changesOf = runs[0]?.branch && runs[0].id !== activeRun?.id ? runs[0].id : null;
  const stream = useMemo(
    () => buildStream(withoutReports(comments, turns), history, filter, transitions ?? [], turns),
    [comments, history, filter, transitions, turns],
  );

  const durationLabels = useMemo(
    () => ({ day: t("durationDay"), hour: t("durationHour"), minute: t("durationMinute"), underMinute: t("durationUnderMinute") }),
    [t],
  );
  // How long it has been in its current list: since the last move (unknown for a ticket that never moved).
  const latestTransition = useMemo(
    () => (transitions ?? []).reduce<Transition | null>((latest, move) => (!latest || Date.parse(move.transitionedAt) > Date.parse(latest.transitionedAt) ? move : latest), null),
    [transitions],
  );


  // Tells the ticket how many comments there are once the first fetch is done, so its header can show the count
  // even while this panel is collapsed.
  useEffect(() => {
    if (!fetching) onCountChange?.(comments.length);
  }, [fetching, comments.length, onCountChange]);

  const kikiCount = comments.filter((c) => isKikiUser(c.user)).length;
  const waiting = waitingFrom !== null && kikiCount <= waitingFrom;

  // Kiki responde en segundo plano: se consulta el hilo hasta que llega su comentario (máx. ~75 s).
  useEffect(() => {
    if (!waiting) return;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      if (tries > 30) {
        setWaitingFrom(null);
        return;
      }
      const data = await apiFetch(`/api/tasks/${taskId}/comments`).then((r) => r.json()).catch(() => null);
      if (Array.isArray(data)) setComments(data);
    }, 2500);
    return () => clearInterval(timer);
  }, [waiting, taskId]);

  const applySuggestion = async (commentId: string) => {
    const res = await apiFetch(`/api/tasks/${taskId}/agent-apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId }),
    });
    if (res.ok) toast.success(t("kikiApplied"));
    else toast.error(t("kikiApplyError"));
    await refresh();
  };

  const undo = async (changeId: string) => {
    const res = await apiFetch(`/api/tasks/${taskId}/agent-undo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ changeId }),
    });
    if (res.ok) {
      toast.success(t("kikiUndone"));
      await refresh();
    } else {
      toast.error(t("kikiUndoError"));
    }
  };

  const resize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 192)}px`;
  };

  // Escribe en el campo y deja el cursor al final del texto nuevo.
  const setText = (text: string, cursor = text.length) => {
    setValue(text);
    setCaret(cursor);
    setPickerDismissed(false);
    setActiveIndex(0);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(cursor, cursor);
      resize();
    });
  };

  const insertMention = (candidate: Candidate) => {
    if (!token) return;
    const before = value.slice(0, token.start);
    const after = value.slice(caret);
    const inserted = `@${candidate.handle} `;
    setText(`${before}${inserted}${after}`, before.length + inserted.length);
  };

  // "Ask Kiki" from the command palette.
  useEffect(() => {
    // A prompt (from the summary card's chips) is written as it is; without one only the mention is.
    const onAsk = (event: Event) => {
      const prompt = (event as CustomEvent<{ prompt?: string } | undefined>).detail?.prompt;
      const text = prompt ?? "@Kiki ";
      setText(value && !/\s$/.test(value) ? `${value} ${text}` : `${value}${text}`);
    };
    window.addEventListener(ASK_KIKI_EVENT, onAsk);
    return () => window.removeEventListener(ASK_KIKI_EVENT, onAsk);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setText only sets state and focuses the field
  }, [value]);

  const openMentionPicker = () => {
    const needsSpace = value && !/\s$/.test(value);
    setText(`${value}${needsSpace ? " " : ""}@`);
  };

  const submit = async () => {
    if (!canEdit || loading) return;
    const trimmed = value.trim();
    if (!trimmed) return;
    setLoading(true);
    const res = await apiFetch(`/api/tasks/${taskId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: trimmed }),
    });
    if (res.ok) {
      const comment = await res.json();
      setComments((prev) => [...prev, comment]);
      if (/(^|[\s(])@kiki\b/i.test(trimmed)) setWaitingFrom(kikiCount);
      if (mentionsClaude(trimmed)) announceClaudeRun();
      setValue("");
      setCaret(0);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }));
    }
    setLoading(false);
  };

  const deleteComment = async (commentId: string) => {
    const res = await apiFetch(`/api/tasks/${taskId}/comments/${commentId}`, { method: "DELETE" });
    if (res.ok) setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (pickerOpen) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex((selected + step + suggestions.length) % suggestions.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        insertMention(suggestions[selected]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation(); // no cierra el modal
        setPickerDismissed(true);
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const quickPrompts = [
    { label: t("kikiChipSummarize"), prompt: t("kikiPromptSummarize") },
    { label: t("kikiChipSubtasks"), prompt: t("kikiPromptSubtasks") },
    { label: t("kikiChipPriority"), prompt: t("kikiPromptPriority") },
  ];

  const ago = (date: string) => formatDistanceToNow(new Date(date), { addSuffix: true, locale: dateFnsLocale });
  const askingClaude = mentionsClaude(value);
  const claudeHint = !askingClaude
    ? null
    : activeRun
      ? tClaude("hintBusy")
      : claudeReady
        ? claude?.repository
          ? tClaude("hintReady", { repository: claude.repository.name, budget: centsToDollars(claude.perRunBudgetCents) })
          : tClaude("hintReadyFiles", { budget: centsToDollars(claude?.perRunBudgetCents ?? 0) })
        : claude?.reason
          ? tClaude(`reason.${claude.reason}`)
          : null;

  return (
    <div className="flex flex-1 flex-col">
      {history.length > 0 && (
        <div role="radiogroup" aria-label={t("streamFilter")} className="flex shrink-0 gap-5 overflow-x-auto border-b [scrollbar-width:none]">
          {[...STREAM_FILTERS, "worklogs" as const].map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={view === id}
              onClick={() => setFilter(id)}
              className="-mb-px inline-flex h-10 shrink-0 cursor-pointer items-center border-b-2 border-transparent text-sm text-muted-foreground transition-colors hover:text-foreground aria-checked:border-foreground aria-checked:font-medium aria-checked:text-foreground pointer-coarse:h-11"
            >
              {t(id === "all" ? "streamAll" : id === "comments" ? "streamComments" : id === "history" ? "streamHistory" : id === "transitions" ? "streamTransitions" : "streamWorklogs")}
            </button>
          ))}
        </div>
      )}
      {view === "worklogs" && (
        <div className="flex flex-1 flex-col py-5">
          <TaskWorklogs taskId={taskId} ownUserId={ownUserId} canManage={canManage} />
        </div>
      )}
      <div
        className={cn(
          "relative flex flex-1 flex-col gap-5 py-5",
          // The line the entries hang from, behind their marks.
          stream.length > 1 && "before:absolute before:inset-y-8 before:left-[0.8125rem] before:w-px before:bg-border",
          view === "worklogs" && "hidden",
        )}
      >
        {fetching && <CommentsSkeleton count={3} />}

        {!fetching && nextCursor && filter !== "comments" && (
          <button
            type="button"
            onClick={loadEarlier}
            disabled={loadingEarlier}
            className="relative mx-auto inline-flex h-7 w-fit cursor-pointer items-center rounded-full border px-3 text-xs text-muted-foreground transition-colors bg-popover hover:bg-muted hover:text-foreground disabled:opacity-60 pointer-coarse:h-11"
          >
            {t("streamEarlier")}
          </button>
        )}

        {!fetching && stream.length === 0 && filter === "history" && (
          <p className="m-auto py-8 text-center text-sm text-muted-foreground">{t("streamHistoryEmpty")}</p>
        )}

        {!fetching && filter === "transitions" && transitions === null && <CommentsSkeleton count={2} />}

        {!fetching && stream.length === 0 && filter === "transitions" && transitions !== null && (
          <p className="m-auto py-8 text-center text-sm text-muted-foreground" data-testid="transitions-empty">
            {t("streamTransitionsEmpty")}
          </p>
        )}

        {!fetching && stream.length === 0 && filter !== "history" && filter !== "transitions" && (
          <div className="m-auto flex max-w-60 flex-col items-center gap-2 py-8 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
              <MessageSquare size={22} />
            </span>
            <p className="text-sm font-medium">{t("noComments")}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{t("emptyCommentsHint")}</p>
          </div>
        )}

        {!fetching &&
          stream.map((item) => {
            if (item.kind === "transition") {
              const move = item.transition as Transition;
              const left = move.durationMs != null && move.fromListTitle ? formatTimeInState(move.durationMs, durationLabels) : null;
              return (
                <div key={item.key} className="relative flex items-start gap-3 text-xs" data-testid="transition-item">
                  <span aria-hidden className="grid w-7 shrink-0 place-items-center pt-0.5">
                    <span className="grid size-5 place-items-center rounded-full bg-muted ring-4 ring-popover text-muted-foreground">
                      <ArrowRight size={11} />
                    </span>
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5 pt-0.5 leading-snug">
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      {move.fromListTitle ? (
                        <>
                          <span className="rounded bg-muted px-1.5 py-0.5 font-medium">{move.fromListTitle}</span>
                          <ArrowRight size={11} aria-hidden className="text-muted-foreground" />
                        </>
                      ) : null}
                      <span className="rounded bg-muted px-1.5 py-0.5 font-medium">{move.toListTitle}</span>
                    </p>
                    <p className="text-muted-foreground">
                      {move.movedByName ? `${move.movedByName} · ` : ""}
                      {ago(move.transitionedAt)}
                      {left ? ` · ${t("timeInState", { duration: left, state: move.fromListTitle ?? "" })}` : ""}
                    </p>
                  </div>
                </div>
              );
            }
            if (item.kind === "history") {
              return (
                <div key={item.key} className="relative flex items-start gap-3 text-xs text-muted-foreground">
                  <span aria-hidden className="grid w-7 shrink-0 place-items-center pt-0.5">
                    <span className="grid size-5 place-items-center rounded-full bg-muted ring-4 ring-popover text-[10px]">
                      {TYPE_ICON[item.log.type] ?? "•"}
                    </span>
                  </span>
                  <p className="min-w-0 flex-1 pt-0.5 leading-snug">
                    <FormattedLogMessage message={item.log.message} />{" "}
                    <span className="whitespace-nowrap">
                      · {ago(item.log.createdAt)}
                    </span>
                  </p>
                </div>
              );
            }
            if (item.kind === "claude") {
              const { turn } = item;
              return (
                <div key={item.key} className="relative flex gap-3">
                  <div className="w-7 shrink-0 pt-2"><Avatar name="Claude" agent claude /></div>
                  <div className="min-w-0 flex-1">
                    <ClaudeEntry turn={turn} time={ago(turn.at)} showChanges={turn.last && turn.run.id === changesOf} canEdit={canEdit} onStopped={() => void reloadRuns()} />
                  </div>
                </div>
              );
            }
            const c = item.comment;
            const byClaude = isClaudeBot(c.user);
            const name = c.user.name || (c.user.isAgent ? "Kiki" : c.user.email);
            return (
              <div key={item.key} className="group relative flex gap-3">
                <div className="w-7 shrink-0 pt-2"><Avatar name={name} agent={c.user.isAgent} kiki={isKikiUser(c.user)} claude={byClaude} /></div>
                <div className="min-w-0 flex-1">
                  <div className="rounded-xl border bg-card px-4 py-3">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="truncate text-sm font-semibold">{name}</span>
                      {c.user.isAgent && !byClaude && (
                        <span className={cn("rounded px-1 text-xs font-medium", KIKI_UI.badge)}>{t("kikiAgent")}</span>
                      )}
                      <span className="text-xs text-muted-foreground">{ago(c.createdAt)}</span>
                      {canEdit && (
                        <button
                          onClick={() => deleteComment(c.id)}
                          aria-label={t("deleteComment")}
                          className="ml-auto rounded p-1 text-muted-foreground opacity-0 transition-all hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                    <div className={cn("min-w-0 wrap-break-word text-sm leading-relaxed", !byClaude && "whitespace-pre-wrap")}>
                      {byClaude ? <ClaudeText>{c.content}</ClaudeText> : <CommentText content={c.content} handles={handles} />}
                    </div>
                  </div>
                  {c.suggestion?.pending && !c.change && canEdit && (
                    <button
                      onClick={() => applySuggestion(c.id)}
                      className={cn("mt-1.5 flex w-fit items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors", KIKI_UI.action)}
                    >
                      <Check size={12} />
                      {t("kikiApply")}
                    </button>
                  )}
                  {c.change && canEdit && !c.change.reverted && (
                    <button
                      onClick={() => undo(c.change!.id)}
                      className="mt-1.5 flex w-fit items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Undo2 size={12} />
                      {t("kikiUndo")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

        {!fetching && filter === "transitions" && latestTransition && (
          <p className="ml-10 rounded-md bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground" data-testid="transitions-current">
            {t("timeInCurrentState", {
              state: latestTransition.toListTitle,
              duration: formatTimeInState(Date.now() - Date.parse(latestTransition.transitionedAt), durationLabels),
            })}
          </p>
        )}

        {waiting && (
          <div className="relative flex items-center gap-3">
            <Avatar name="Kiki" agent />
            <p className={cn("flex animate-pulse items-center gap-1.5 text-xs", KIKI_UI.soft)}>{t("kikiThinking")}</p>
          </div>
        )}
      </div>

      {canEdit && view !== "worklogs" && (
        // The one place to write: people, @Kiki and @Claude. It stays at the bottom of the screen while the thread is in view.
        <div className="sticky bottom-0 z-20 -mx-1 bg-popover px-1 pb-4 pt-1">
          {pickerOpen && (
            <ul
              id={`mention-list-${taskId}`}
              role="listbox"
              aria-label={t("mentionSomeone")}
              className="absolute inset-x-1 bottom-full z-10 mb-1 overflow-hidden rounded-xl border bg-popover p-1 shadow-lg"
            >
              {suggestions.map((candidate, index) => (
                <li
                  key={candidate.key}
                  role="option"
                  aria-selected={index === selected}
                  // mousedown (no click) para no quitarle el foco al campo antes de insertar
                  onMouseDown={(event) => {
                    event.preventDefault();
                    insertMention(candidate);
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm",
                    index === selected && "bg-muted",
                  )}
                >
                  <Avatar name={candidate.handle} agent={candidate.agent} claude={candidate.claude} />
                  <span className="flex-1 truncate">{candidate.handle}</span>
                  {candidate.agent && <span className="text-xs text-muted-foreground">{candidate.claude ? tClaude("candidateHint") : t("kikiAgentHint")}</span>}
                </li>
              ))}
            </ul>
          )}

          {/* One line until it is focused or has text; the AI shortcuts live in one menu next to Send. */}
          <div className="group/composer flex items-end gap-1 rounded-xl border bg-card pr-1.5 shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-ring/40">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setCaret(event.target.selectionStart);
                setPickerDismissed(false);
                setActiveIndex(0);
                resize();
              }}
              onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
              onKeyDown={onKeyDown}
              placeholder={claudeReady ? tClaude("composerPlaceholder") : t("kikiHintPlaceholder")}
              rows={1}
              disabled={loading}
              role="combobox"
              aria-expanded={pickerOpen}
              aria-controls={`mention-list-${taskId}`}
              aria-autocomplete="list"
              aria-haspopup="listbox"
              className="block max-h-48 min-h-10 w-full min-w-0 resize-none bg-transparent px-3.5 py-2.5 text-sm outline-none transition-[min-height] placeholder:text-muted-foreground focus:min-h-16 not-placeholder-shown:min-h-16"
            />
            {/* mousedown is prevented on the plain buttons so the text box keeps focus and does not collapse under the click */}
            <div className="flex shrink-0 items-center gap-0.5 pb-1">
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={openMentionPicker}
                title={t("mentionSomeone")}
                aria-label={t("mentionSomeone")}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <AtSign size={15} />
              </button>
              {claudeReady && !askingClaude && (
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setText(`@Claude ${value}`)}
                  title={tClaude("ask")}
                  aria-label={tClaude("ask")}
                  className="rounded-md p-1.5 text-[#D97757] transition-colors hover:bg-[#D97757]/15"
                >
                  <ClaudeLogo size={15} />
                </button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger
                  title={t("kikiMenu")}
                  aria-label={t("kikiMenu")}
                  className="rounded-md p-1.5 text-violet-600 transition-colors hover:bg-violet-500/15 dark:text-violet-300"
                >
                  <Sparkles size={15} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" side="top" className="w-56">
                  <DropdownMenuItem
                    onClick={() => setText(value && !/\s$/.test(value) ? `${value} @Kiki ` : `${value}@Kiki `)}
                    className="cursor-pointer text-xs"
                  >
                    <Sparkles size={13} className="text-violet-600 dark:text-violet-300" />
                    {t("kikiInsert")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {quickPrompts.map((chip) => (
                    <DropdownMenuItem
                      key={chip.label}
                      onClick={() => setText(`${chip.prompt} `)}
                      className="cursor-pointer text-xs"
                    >
                      {chip.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <span className="hidden items-center group-focus-within/composer:inline-flex">
                <FieldGroupInfoHint text={t("commentHint")} side="top" align="end" />
              </span>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={submit}
                disabled={loading || !value.trim()}
                aria-label={t("send")}
                className="grid size-8 place-items-center rounded-full bg-primary pointer-coarse:size-11 text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-30"
              >
                <Send size={14} />
              </button>
            </div>
          </div>
          {claudeHint && (
            <p className="flex items-center gap-1.5 px-3 pt-1.5 text-xs text-muted-foreground" data-testid="claude-hint">
              <ClaudeLogo size={12} className="text-[#D97757]" />
              {claudeHint}
            </p>
          )}
        </div>
      )}
      <div ref={endRef} aria-hidden />
    </div>
  );
}
