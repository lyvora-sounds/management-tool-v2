"use client";

import { useEffect, useRef, useState } from "react";
import { Link2, Lock, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { apiFetch } from "@/lib/apiClient";
import { filterSlashItems } from "@/lib/slashMenu";
import {
  groupRelations,
  openBlockers,
  RELATION_REQUESTS,
  type RelationRequest,
  type TicketRelation,
} from "@/lib/ticketRelations";
import { cn } from "@/lib/utils";
import { useBoardAccess } from "../BoardAccess";
import { useBoardRelations } from "../BoardRelations";
import { RelationSuggestionList } from "../RelationSuggestionList";

/** A ticket of the board that a relation can point at. */
export type RelationCandidate = { id: string; key: string; title: string; completed: boolean };

type State = { taskId: string; relations: TicketRelation[] | null };

const TYPE_LABEL_KEYS = {
  blocks: "relationTypeBlocks",
  depends_on: "relationTypeDependsOn",
  relates_to: "relationTypeRelatesTo",
  duplicates: "relationTypeDuplicates",
} as const satisfies Record<RelationRequest, string>;

/** What the API said when it refused, else the fallback: a loop or a duplicate explains itself. */
async function messageOf(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string };
    return body.message || fallback;
  } catch {
    return fallback;
  }
}

/**
 * The ticket's relations as one more property: Blocks, Blocked by, Related and Duplicates, each a chip with the other
 * ticket's key and title, a dot for its state and an X to take the relation off. A viewer sees the chips and no
 * controls. A ticket held by one that is not done says so. Choosing a type and a ticket from the picker creates the
 * relation; when the API refuses (a loop, a duplicate) its message is shown.
 */
export function TaskRelations({
  taskId,
  revealed,
  candidates,
  onCountChange,
  onDismiss,
  onOpenTicket,
  onChanged,
}: {
  taskId: string;
  /** The person chose Relations in the "Add property" menu: the section is drawn even while it is empty. */
  revealed: boolean;
  candidates: RelationCandidate[];
  onCountChange?: (count: number) => void;
  /** The empty section was taken off the ticket again. */
  onDismiss?: () => void;
  onOpenTicket: (taskId: string) => void;
  /** A relation was added or removed. */
  onChanged?: () => void;
}) {
  const t = useTranslations("task");
  const tSuggest = useTranslations("relationSuggestions");
  const tFeedback = useTranslations("feedback");
  const { canEdit } = useBoardAccess();
  const { suggestions } = useBoardRelations();
  const [state, setState] = useState<State>({ taskId, relations: null });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [type, setType] = useState<RelationRequest>("blocks");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const countRef = useRef(onCountChange);
  useEffect(() => {
    countRef.current = onCountChange;
  });

  // Another ticket starts from nothing, so the previous one's chips are never shown under the new title.
  if (state.taskId !== taskId) setState({ taskId, relations: null });
  const relations = state.taskId === taskId ? state.relations : null;

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/tasks/${taskId}/relations`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { relations?: TicketRelation[] } | null) => {
        if (cancelled) return;
        const loaded = data?.relations ?? [];
        setState({ taskId, relations: loaded });
        countRef.current?.(loaded.length);
      })
      .catch(() => {
        if (!cancelled) setState({ taskId, relations: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  const update = (next: TicketRelation[]) => {
    setState({ taskId, relations: next });
    countRef.current?.(next.length);
    onChanged?.();
  };

  const add = async (candidate: RelationCandidate) => {
    if (!relations || saving) return;
    setSaving(true);
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/relations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, taskId: candidate.id }),
      });
      if (!response.ok) {
        toast.error(await messageOf(response, t("relationAddFailed")));
        return;
      }
      update([...relations, (await response.json()) as TicketRelation]);
      setPickerOpen(false);
      setQuery("");
    } catch {
      toast.error(t("relationAddFailed"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (relation: TicketRelation) => {
    if (!relations) return;
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/relations/${relation.id}`, { method: "DELETE" });
      if (!response.ok) {
        toast.error(await messageOf(response, t("relationRemoveFailed")));
        return;
      }
      update(relations.filter((entry) => entry.id !== relation.id));
      // Reversible, so no "are you sure": it is done, and one click brings it back.
      toast(tFeedback("relationRemoved"), { action: { label: tFeedback("undo"), onClick: () => void restore(relation) } });
    } catch {
      toast.error(t("relationRemoveFailed"));
    }
  };

  const restore = async (relation: TicketRelation) => {
    const request: RelationRequest = relation.type === "blocks" ? (relation.direction === "outgoing" ? "blocks" : "depends_on") : relation.type;
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/relations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: request, taskId: relation.task.id }),
      });
      if (!response.ok) {
        toast.error(await messageOf(response, tFeedback("relationRestoreFailed")));
        return;
      }
      const restored = (await response.json()) as TicketRelation;
      setState((current) => (current.taskId === taskId ? { taskId, relations: [...(current.relations ?? []), restored] } : current));
      countRef.current?.((relations?.length ?? 0));
      onChanged?.();
      toast.success(tFeedback("relationRestored"));
    } catch {
      toast.error(tFeedback("relationRestoreFailed"));
    }
  };

  if (relations === null) return null;
  const hasAny = relations.length > 0;
  // What Kiki proposed for this ticket (asked for on the roadmap), so it can be accepted or dismissed from here too.
  const proposed = canEdit ? suggestions.filter((s) => s.from.id === taskId || s.to.id === taskId) : [];
  if (!hasAny && proposed.length === 0 && !(revealed && canEdit)) return null;

  const groups = groupRelations(relations);
  const waiting = openBlockers(relations);
  const sections = [
    { id: "blocks", label: t("relationBlocks"), items: groups.blocks },
    { id: "blockedBy", label: t("relationBlockedBy"), items: groups.blockedBy },
    { id: "related", label: t("relationRelated"), items: groups.related },
    { id: "duplicates", label: t("relationDuplicates"), items: groups.duplicates },
  ].filter((section) => section.items.length > 0);

  const matches = filterSlashItems(
    candidates.filter((candidate) => candidate.id !== taskId).map((candidate) => ({ ...candidate, label: `${candidate.key} ${candidate.title}` })),
    query,
  ).slice(0, 30);

  const picker = canEdit && (
    <Popover open={pickerOpen} onOpenChange={(open) => (setPickerOpen(open), open || setQuery(""))}>
      <PopoverTrigger
        aria-label={t("relationAdd")}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-dashed px-2.5 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:h-11"
      >
        <Plus size={14} aria-hidden />
        <span>{t("relationAdd")}</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] gap-2 p-2">
        <div role="radiogroup" aria-label={t("relationType")} className="grid grid-cols-2 gap-1">
          {RELATION_REQUESTS.map((request) => (
            <button
              key={request}
              type="button"
              role="radio"
              aria-checked={type === request}
              onClick={() => setType(request)}
              className={cn(
                "cursor-pointer rounded-md border px-2 py-1 text-xs font-medium transition-colors pointer-coarse:min-h-11",
                type === request ? "border-brand bg-brand/10 text-brand" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t(TYPE_LABEL_KEYS[request])}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={query}
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && matches[0]) {
              event.preventDefault();
              if (event.nativeEvent.isComposing || event.keyCode === 229) return;
              void add(matches[0]);
            }
          }}
          placeholder={t("relationPick")}
          aria-label={t("relationPick")}
          className="h-9 w-full rounded-md border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-1 focus-visible:ring-ring pointer-coarse:h-11"
        />
        <ul role="list" className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
          {matches.map((candidate) => (
            <li key={candidate.id}>
              <button
                type="button"
                disabled={saving}
                aria-label={`${candidate.key} ${candidate.title}`}
                onClick={() => void add(candidate)}
                className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted disabled:opacity-60 pointer-coarse:min-h-11"
              >
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", candidate.completed ? "bg-emerald-500" : "bg-amber-500")} />
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{candidate.key}</span>
                <span className="min-w-0 truncate">{candidate.title}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">{t("relationNone")}</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );

  return (
    <section data-prop="relations" aria-label={t("relationGroup")} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <Link2 size={12} aria-hidden />
          {t("relations")}
        </h3>
        {waiting > 0 && (
          <span
            title={t("relationBlockedTitle", { count: waiting })}
            className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            <Lock size={11} aria-hidden />
            {t("relationBlockedMark")}
            <span className="sr-only">{t("relationBlockedTitle", { count: waiting })}</span>
          </span>
        )}
      </div>

      {!hasAny && (
        <div className="flex items-center gap-2">
          {picker}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t("removeProperty", { name: t("relations") })}
              title={t("removeProperty", { name: t("relations") })}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:size-11"
            >
              <X size={14} aria-hidden />
            </button>
          )}
        </div>
      )}

      {sections.map((section) => (
        <div key={section.id} role="group" aria-label={section.label} className="flex flex-wrap items-center gap-1.5">
          <span className="w-24 shrink-0 text-xs font-medium text-muted-foreground">{section.label}</span>
          {section.items.map((relation) => {
            const key = relation.task.key ?? "";
            const name = [key, relation.task.title].filter(Boolean).join(" ");
            return (
              <span
                key={relation.id}
                className="inline-flex min-h-7 max-w-full items-center rounded-md border bg-muted/40 pointer-coarse:min-h-11"
              >
                <button
                  type="button"
                  onClick={() => onOpenTicket(relation.task.id)}
                  aria-label={t("relationOpen", { key: name })}
                  title={name}
                  className="flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-2 py-0.5 text-sm hover:bg-muted pointer-coarse:min-h-11"
                >
                  <span
                    aria-hidden
                    className={cn("size-2 shrink-0 rounded-full", relation.task.completed ? "bg-emerald-500" : "bg-amber-500")}
                  />
                  <span className="sr-only">{relation.task.completed ? t("relationDone") : t("relationTodo")}</span>
                  {key && <span className="shrink-0 font-mono text-xs text-muted-foreground">{key}</span>}
                  <span className={cn("min-w-0 max-w-56 truncate", relation.task.archived && "italic text-muted-foreground")}>
                    {relation.task.title}
                  </span>
                  {relation.task.archived && <span className="shrink-0 text-xs text-muted-foreground">({t("relationArchived")})</span>}
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void remove(relation)}
                    aria-label={t("relationRemove", { key: name })}
                    title={t("relationRemove", { key: name })}
                    className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:size-11"
                  >
                    <X size={12} aria-hidden />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      ))}

      {hasAny && picker && <div>{picker}</div>}

      {proposed.length > 0 && (
        <div role="group" aria-label={tSuggest("ticketTitle")} className="flex flex-col gap-1.5" data-testid="task-relation-suggestions">
          <span className="text-xs font-medium text-muted-foreground">{tSuggest("ticketTitle")}</span>
          <RelationSuggestionList items={proposed} viewpoint={taskId} onOpenTicket={onOpenTicket} onAccepted={(relation) => update([...relations, relation])} />
        </div>
      )}
    </section>
  );
}
