"use client";

import { useEffect, useState, type RefObject } from "react";
import { Calendar, ExternalLink, Layers, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { apiFetch } from "@/lib/apiClient";
import { dateLocale } from "@/i18n/routing";
import { descriptionExcerpt } from "@/lib/ticketPeek";
import { cn } from "@/lib/utils";
import type { CommentItem } from "../TaskComments/TaskComments.types";
import { PriorityMark } from "../TaskPriority/PriorityMark";
import { getPriority } from "../TaskPriority/TaskPriority.constants";
import type { TaskWithLabels } from "./TaskCard.types";

type LastComment = { state: "loading" } | { state: "none" } | { state: "found"; comment: CommentItem };

/**
 * A read-only look at a ticket from the board, without opening it: title, where it is, its chips, the start of the
 * description and the last comment. It anchors to the card it belongs to (an empty, click-through span in the card),
 * the open button has the focus so Enter opens the ticket, and Escape closes it and gives the focus back to the card.
 */
export function TaskPeek({
  task,
  listTitle,
  open,
  onOpenChange,
  onOpenTicket,
  cardRef,
}: {
  task: TaskWithLabels;
  listTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenTicket: () => void;
  cardRef: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations("task");
  const tPriority = useTranslations("priority");
  const locale = useLocale();
  const [last, setLast] = useState<LastComment>({ state: "loading" });
  const commentCount = task._count?.comments ?? 0;

  useEffect(() => {
    if (!open) return;
    if (commentCount === 0) {
      // Nothing to fetch: the card already says there are no comments.
      const timer = window.setTimeout(() => setLast({ state: "none" }), 0);
      return () => window.clearTimeout(timer);
    }
    let cancelled = false;
    apiFetch(`/api/tasks/${task.id}/comments`)
      .then((response) => (response.ok ? response.json() : []))
      .then((data: unknown) => {
        if (cancelled) return;
        const comments = Array.isArray(data) ? (data as CommentItem[]) : [];
        const comment = comments[comments.length - 1];
        setLast(comment ? { state: "found", comment } : { state: "none" });
      })
      .catch(() => {
        if (!cancelled) setLast({ state: "none" });
      });
    return () => {
      cancelled = true;
      setLast({ state: "loading" });
    };
  }, [open, task.id, commentCount]);

  const priority = getPriority(task.priority);
  const excerpt = descriptionExcerpt(task.description);
  const due = task.dueDate ? new Date(task.dueDate) : null;
  const person = task.assignee;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        tabIndex={-1}
        aria-hidden
        render={<span className="pointer-events-none absolute inset-0 rounded-lg" />}
      />
      <PopoverContent
        align="start"
        sideOffset={6}
        finalFocus={cardRef}
        aria-label={t("peekTitle")}
        className="w-96 max-w-[calc(100vw-2rem)] gap-3"
      >
        <div className="flex items-start gap-2">
          <h3 className={cn("min-w-0 flex-1 break-words text-base font-semibold leading-snug", task.completed && "text-muted-foreground line-through")}>
            {task.title}
          </h3>
          <Button type="button" size="sm" onClick={onOpenTicket} className="shrink-0 gap-1.5">
            <ExternalLink size={13} aria-hidden />
            {t("peekOpen")}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="rounded border bg-muted/50 px-1.5 py-0.5 font-medium text-foreground">{listTitle}</span>
          {priority && (
            <span className="inline-flex items-center gap-1">
              <PriorityMark priority={priority} label={tPriority(priority.value)} />
              {tPriority(priority.value)}
            </span>
          )}
          {task.epic && (
            <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white" style={{ backgroundColor: task.epic.color }}>
              <Layers size={10} aria-hidden />
              {task.epic.title}
            </span>
          )}
          {task.quarter && <span className="rounded bg-muted px-1 py-0.5 font-medium">{task.quarter}</span>}
          {due && (
            <span className="inline-flex items-center gap-1">
              <Calendar size={11} aria-hidden />
              {due.toLocaleDateString(dateLocale(locale), { day: "2-digit", month: "short" })}
            </span>
          )}
          {person && (
            <span className="inline-flex items-center gap-1">
              <User size={11} aria-hidden />
              {person.name ?? person.email}
            </span>
          )}
          {task.labels.map(({ label }) => (
            <span key={label.id} className="rounded px-1.5 py-0.5 text-[10px] font-medium text-white" style={{ backgroundColor: label.color }}>
              {label.title}
            </span>
          ))}
        </div>

        <p className={cn("line-clamp-6 text-sm leading-relaxed", !excerpt && "text-muted-foreground")}>
          {excerpt || t("descriptionPlaceholder")}
        </p>

        <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("peekLastComment")}</p>
          {last.state === "found" ? (
            <p className="line-clamp-3 break-words">
              <span className="font-medium">{last.comment.user.name ?? last.comment.user.email}: </span>
              {last.comment.content}
            </p>
          ) : (
            <p className="text-muted-foreground">{last.state === "loading" ? "…" : t("noComments")}</p>
          )}
        </div>

        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Kbd className="rounded border px-1">↵</Kbd> {t("peekHintOpen")}
          <Kbd className="ml-2 rounded border px-1">Esc</Kbd> {t("peekHintClose")}
        </p>
      </PopoverContent>
    </Popover>
  );
}
