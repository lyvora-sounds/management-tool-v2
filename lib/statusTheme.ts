export const ASSIGNEE_REQUIRED_FOR_IN_PROGRESS_CODE =
  "ASSIGNEE_REQUIRED_FOR_IN_PROGRESS" as const;

export function isDoneList(title: string | null | undefined): boolean {
  const s = (title ?? "").toLowerCase().trim();
  return (
    s.includes("hecho") ||
    s.includes("done") ||
    s.includes("completad") ||
    s.includes("finaliz")
  );
}

export function isInProgressList(title: string | null | undefined): boolean {
  if (isDoneList(title)) return false;
  const s = (title ?? "").toLowerCase().trim();
  return (
    s.includes("progres") ||
    s.includes("curso") ||
    s.includes("doing") ||
    s.includes("desarrollo") ||
    s.includes("progress")
  );
}

export function requiresAssigneeForList(
  listTitle: string | null | undefined,
  assigneeId: string | null | undefined,
): boolean {
  return isInProgressList(listTitle) && !assigneeId;
}

export function shouldBlockDragOverList(params: {
  targetListId: string;
  targetListTitle: string | null | undefined;
  dragOriginListId: string | null;
  assigneeId: string | null | undefined;
}): boolean {
  if (params.targetListId === params.dragOriginListId) return false;
  return requiresAssigneeForList(params.targetListTitle, params.assigneeId);
}

export function resolveDragEndGuard(params: {
  fromListId: string | null;
  currentListId: string;
  intendedListId: string;
  intendedListTitle: string | null | undefined;
  assigneeId: string | null | undefined;
}): "allow" | "restore-origin" | "block-assignee-required" {
  if (
    params.intendedListId === params.fromListId &&
    params.currentListId !== params.fromListId
  ) {
    return "restore-origin";
  }
  if (
    params.intendedListId !== params.fromListId &&
    requiresAssigneeForList(params.intendedListTitle, params.assigneeId)
  ) {
    return "block-assignee-required";
  }
  return "allow";
}

export type ApiErrorPayload = {
  error?: unknown;
  message?: unknown;
};

export function isAssigneeRequiredError(
  body: ApiErrorPayload | null | undefined,
): boolean {
  return body?.error === ASSIGNEE_REQUIRED_FOR_IN_PROGRESS_CODE;
}

export async function readApiError(
  response: Response,
): Promise<ApiErrorPayload | null> {
  try {
    const data = (await response.json()) as unknown;
    if (data && typeof data === "object") {
      return data as ApiErrorPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function resolveTaskErrorMessage(
  body: ApiErrorPayload | null | undefined,
  messages: { assigneeRequired: string; fallback: string },
): string {
  if (isAssigneeRequiredError(body)) return messages.assigneeRequired;
  if (typeof body?.message === "string" && body.message.trim().length > 0) {
    return body.message;
  }
  return messages.fallback;
}

export function isTodoList(title: string | null | undefined): boolean {
  const s = (title ?? "").toLowerCase().trim();
  return (
    s.includes("hacer") ||
    s.includes("todo") ||
    s.includes("to do") ||
    s.includes("pendient") ||
    s.includes("backlog")
  );
}

export const LIST_STAGES = ["backlog", "active", "done"] as const;
export type ListStage = (typeof LIST_STAGES)[number];

type StagedList = { title?: string | null; stage?: string | null; effectiveStage?: string | null };

function knownStage(stage: string | null | undefined): ListStage | null {
  return stage && (LIST_STAGES as readonly string[]).includes(stage) ? (stage as ListStage) : null;
}

/** The stage a title suggests. Any other title (review, QA, custom columns) counts as active work. */
export function inferListStage(title: string | null | undefined): ListStage {
  if (isDoneList(title)) return "done";
  if (isInProgressList(title)) return "active";
  if (isTodoList(title)) return "backlog";
  return "active";
}

/** A list's workflow stage, as kiki-api computes it: the one an admin set, otherwise the one its title suggests. */
export function listStageOf(list: StagedList): ListStage {
  if (list.stage !== undefined) return knownStage(list.stage) ?? inferListStage(list.title);
  return knownStage(list.effectiveStage) ?? inferListStage(list.title);
}

/** Whether moving a ticket into `list` completes it. */
export function isDoneStage(list: StagedList): boolean {
  return listStageOf(list) === "done";
}

/** The following column by `order`. The last column completes the ticket. A done-titled column completes it too. */
export function nextListAfterMerge<T extends { id: string; order: number; title: string } & StagedList>(
  lists: T[],
  currentListId: string,
): { listId: string | null; complete: boolean } {
  const ordered = [...lists].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const index = ordered.findIndex((list) => list.id === currentListId);
  if (index < 0) return { listId: null, complete: false };
  const next = ordered[index + 1];
  if (!next) return { listId: null, complete: true };
  return { listId: next.id, complete: isDoneStage(next) };
}

export function targetListForCompletion<T extends { id: string; title: string } & StagedList>(
  lists: T[],
  currentListId: string,
  nextCompleted: boolean,
): T | null {
  const target = nextCompleted
    ? lists.find((l) => isDoneStage(l))
    : (lists.find((l) => listStageOf(l) === "backlog") ?? lists.find((l) => !isDoneStage(l)) ?? lists[0]);
  if (!target || target.id === currentListId) return null;
  return target;
}

export function getStatusTheme(title: string, completed?: boolean) {
  const s = (title ?? "").toLowerCase().trim();
  if (completed || isDoneList(title)) {
    return {
      bg: "bg-emerald-500/10 dark:bg-emerald-950/30",
      text: "text-emerald-700 dark:text-emerald-300",
      border: "border-emerald-500/30 dark:border-emerald-700/40",
      dot: "bg-emerald-500",
      isDone: true,
      label: title,
    };
  }
  if (isInProgressList(title)) {
    return {
      bg: "bg-blue-500/10 dark:bg-blue-950/30",
      text: "text-blue-700 dark:text-blue-300",
      border: "border-blue-500/30 dark:border-blue-700/40",
      dot: "bg-blue-500",
      isDone: false,
      label: title,
    };
  }
  if (
    s.includes("revis") ||
    s.includes("review") ||
    s.includes("qa") ||
    s.includes("test") ||
    s.includes("evalua")
  ) {
    return {
      bg: "bg-purple-500/10 dark:bg-purple-950/30",
      text: "text-purple-700 dark:text-purple-300",
      border: "border-purple-500/30 dark:border-purple-700/40",
      dot: "bg-purple-500",
      isDone: false,
      label: title,
    };
  }
  if (isTodoList(title)) {
    return {
      bg: "bg-slate-500/10 dark:bg-slate-800/40",
      text: "text-slate-700 dark:text-slate-300",
      border: "border-slate-500/25 dark:border-slate-700/40",
      dot: "bg-slate-400 dark:bg-slate-500",
      isDone: false,
      label: title,
    };
  }
  return {
    bg: "bg-zinc-500/10 dark:bg-zinc-800/30",
    text: "text-zinc-700 dark:text-zinc-300",
    border: "border-zinc-500/20 dark:border-zinc-700/30",
    dot: "bg-zinc-400 dark:bg-zinc-500",
    isDone: false,
    label: title,
  };
}
