"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  CheckSquare2,
  MessageSquare,
  Paperclip,
  Calendar,
  Lock,
  Eye,
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TaskCardProps } from "./TaskCard.types";
import { TaskActions } from "../TaskActions/TaskActions";
import { useBoardStore } from "../../store/useBoardStore";
import { getPriority } from "../TaskPriority/TaskPriority.constants";
import { PriorityMark } from "../TaskPriority/PriorityMark";
import {
  readApiError,
  requiresAssigneeForList,
  resolveTaskErrorMessage,
  targetListForCompletion,
} from "@/lib/statusTheme";
import { toast } from "sonner";
import { useBoardAccess } from "../BoardAccess";
import { displayCustomFieldValue } from "@/lib/customValueUtils";
import { useLocale, useTranslations } from "next-intl";
import { useHierarchyStep } from "../TaskHierarchy/HierarchySteps";
import { dateLocale } from "@/i18n/routing";
import { useAppearance } from "@/components/Appearance/AppearanceProvider";
import { apiFetch } from "@/lib/apiClient";
import { boardTaskHref } from "@/lib/boardTaskUrl";
import { useShortcutsEnabled } from "@/lib/useShortcutsEnabled";
import { TaskPeek } from "./TaskPeek";
import { useBoardRelations } from "../BoardRelations";

function getInitials(name: string | null | undefined, email: string | undefined) {
  if (name)
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  if (email) return email[0].toUpperCase();
  return "?";
}

export function TaskCard({
  task,
  listId,
}: TaskCardProps) {
  const t = useTranslations("task");
  const tPriority = useTranslations("priority");
  const locale = useLocale();
  const { card: show } = useAppearance().appearance;
  const { blockedIds } = useBoardRelations();
  const blocked = blockedIds.has(task.id) && !task.completed;
  const updateTask = useBoardStore((s) => s.updateTask);
  const lists = useBoardStore((s) => s.lists);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ticketOpen = searchParams.get("taskId") === task.id;
  const [completed, setCompleted] = useState(task.completed);
  const { canEdit } = useBoardAccess();

  const openTicket = () => {
    router.replace(boardTaskHref(pathname, searchParams, task.id), { scroll: false });
  };

  // The quick look: Space on the focused card (or the eye button) shows the ticket without opening it.
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [peekOpen, setPeekOpen] = useState(false);
  const shortcutsOn = useShortcutsEnabled();
  const listTitle = lists.find((list) => list.id === listId)?.title ?? "";
  const onCardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Only when the card itself has the focus: its own buttons and menus keep their keys.
    if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key === "Enter") {
      e.preventDefault();
      openTicket();
    } else if (e.key === " " && shortcutsOn) {
      e.preventDefault();
      setPeekOpen(true);
    }
  };

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", task, listId },
    disabled: ticketOpen || !canEdit,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  const hierarchyStep = useHierarchyStep(task.id);

  const titleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const list of lists) {
      for (const item of list.tasks) {
        map.set(item.id, item.title);
      }
    }
    return map;
  }, [lists]);

  const toggleCompleted = async () => {
    if (!canEdit) return;
    const next = !completed;
    const boardLists = useBoardStore.getState().lists;
    const targetList = targetListForCompletion(boardLists, listId, next);

    if (targetList) {
      const effectiveAssigneeId = task.assigneeId ?? task.assignee?.id ?? null;
      if (requiresAssigneeForList(targetList.title, effectiveAssigneeId)) {
        toast.error(t("assigneeRequiredForInProgress"));
        return;
      }

      const prevList = boardLists.find((l) => l.id === listId);
      const prevIndex = prevList?.tasks.findIndex((item) => item.id === task.id) ?? 0;

      useBoardStore
        .getState()
        .moveTask(task.id, listId, targetList.id, targetList.tasks.length);
      useBoardStore
        .getState()
        .updateTask(targetList.id, task.id, { completed: next });
      setCompleted(next);

      const revert = () => {
        useBoardStore
          .getState()
          .moveTask(task.id, targetList.id, listId, Math.max(0, prevIndex));
        useBoardStore
          .getState()
          .updateTask(listId, task.id, { completed: !next });
        setCompleted(!next);
      };

      try {
        const res = await apiFetch(`/api/tasks/updateTask/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listId: targetList.id,
            completed: next,
          }),
        });
        if (!res.ok) {
          const errBody = await readApiError(res);
          revert();
          toast.error(
            resolveTaskErrorMessage(errBody, {
              assigneeRequired: t("assigneeRequiredForInProgress"),
              fallback: t("moveError"),
            }),
          );
        }
      } catch {
        revert();
        toast.error(t("moveError"));
      }
    } else {
      setCompleted(next);
      updateTask(listId, task.id, { completed: next });
      try {
        const res = await apiFetch(`/api/tasks/updateTask/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed: next }),
        });
        if (!res.ok) {
          const errBody = await readApiError(res);
          setCompleted(!next);
          updateTask(listId, task.id, { completed: !next });
          toast.error(
            resolveTaskErrorMessage(errBody, {
              assigneeRequired: t("assigneeRequiredForInProgress"),
              fallback: t("moveError"),
            }),
          );
        }
      } catch {
        setCompleted(!next);
        updateTask(listId, task.id, { completed: !next });
        toast.error(t("moveError"));
      }
    }
  };

  const priority = getPriority(task.priority);
  const subtasks = task.subtasks ?? [];
  const subtaskTotal = subtasks.length;
  const subtaskDone = subtasks.filter((s) => s.completed).length;
  const commentCount = task._count?.comments ?? 0;
  const attachmentCount = task._count?.attachments ?? 0;

  const due = task.dueDate ? new Date(task.dueDate) : null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isOverdue = due && due < today && !completed;
  const isDueSoon =
    due &&
    !isOverdue &&
    due.getTime() - today.getTime() <= 3 * 24 * 60 * 60 * 1000;

  const showDue = show.dueDate && Boolean(due);
  const showSubtasks = show.subtasks && subtaskTotal > 0;
  const showActivity = show.activity && (commentCount > 0 || attachmentCount > 0);
  const showPeople = show.people && Boolean(task.assignee || task.qa);
  const hasFooter = showDue || showSubtasks || showActivity || showPeople;
  const hasTags =
    show.tags &&
    Boolean(
      task.epic || task.quarter || (task.customValues && task.customValues.length > 0),
    );

  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        cardRef.current = node;
      }}
      style={style}
      {...(canEdit ? attributes : { tabIndex: 0 })}
      {...(canEdit ? listeners : {})}
      onKeyDown={onCardKeyDown}
      className={cn(
        "group relative bg-background rounded-lg px-(--card-px) py-(--card-py) shadow-sm border text-(length:--card-text) hover:border-brand/50 transition-colors flex flex-col gap-(--card-gap)",
        canEdit && "cursor-grab active:cursor-grabbing",
      )}
    >
      <TaskPeek
        task={task}
        listTitle={listTitle}
        open={peekOpen}
        onOpenChange={setPeekOpen}
        onOpenTicket={() => {
          setPeekOpen(false);
          openTicket();
        }}
        cardRef={cardRef}
      />
      {/* Top row: title, priority and, on hover or focus, the quick actions. Nothing is reserved on the left. */}
      <div className="flex items-start gap-2">
        {hierarchyStep && (
          <span
            title={t("hierarchyStepTitle", { step: hierarchyStep.step, total: hierarchyStep.total, root: titleById.get(hierarchyStep.rootId) ?? "" })}
            className="shrink-0 rounded border bg-muted/50 px-1 font-mono text-xs leading-4 tabular-nums text-muted-foreground"
          >
            {String(hierarchyStep.step).padStart(2, "0")}
          </span>
        )}

        <span
          className={cn(
            "min-w-0 flex-1 cursor-pointer break-words line-clamp-2 leading-snug",
            completed && "line-through text-muted-foreground",
          )}
          title={task.title.length > 48 ? task.title : undefined}
          onClick={openTicket}
        >
          {task.title}
        </span>

        {show.priority && priority && (
          <PriorityMark priority={priority} label={tPriority(priority.value)} className="mt-[3px]" />
        )}

        {canEdit && (
          // With a mouse the controls float over the end of the first line when the card is hovered or focused, so
          // they take no room. On a touch screen there is no hover: only the menu is shown, in the row, with a
          // 44 px target that is pulled into the card's padding so the card does not grow.
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute right-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded-md bg-background/95 opacity-0 shadow-sm ring-1 ring-border transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:static pointer-coarse:-my-3 pointer-coarse:-mr-2 pointer-coarse:bg-transparent pointer-coarse:opacity-100 pointer-coarse:shadow-none pointer-coarse:ring-0"
          >
            <Tooltip>
              <TooltipTrigger
                delay={200}
                render={
                  <button
                    type="button"
                    onClick={() => setPeekOpen(true)}
                    aria-label={t("peekTitle")}
                    className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:hidden"
                  />
                }
              >
                <Eye size={15} />
              </TooltipTrigger>
              <TooltipContent side="top">
                {t("peekTitle")}
                {shortcutsOn && <kbd data-slot="kbd" className="ml-1 rounded bg-background/20 px-1 font-mono text-xs">Space</kbd>}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                delay={200}
                render={
                  <button
                    type="button"
                    onClick={toggleCompleted}
                    aria-label={completed ? t("markReopen") : t("markCompleted")}
                    className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-primary pointer-coarse:hidden"
                  />
                }
              >
                {completed ? (
                  <CheckCircle2 size={15} className="text-primary" />
                ) : (
                  <Circle size={15} />
                )}
              </TooltipTrigger>
              <TooltipContent side="top">
                {completed ? t("markReopen") : t("markCompleted")}
              </TooltipContent>
            </Tooltip>
            <TaskActions taskId={task.id} listId={listId} />
          </div>
        )}
      </div>

      {hasTags && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {task.epic && (
            <span
              className="text-xs font-semibold px-1.5 py-0.2 rounded text-white"
              style={{ backgroundColor: task.epic.color }}
            >
              {task.epic.title}
            </span>
          )}
          {task.quarter && (
            <span className="text-xs text-muted-foreground font-medium px-1 py-0.2 rounded bg-muted">
              {task.quarter}
            </span>
          )}
          {(task.customValues ?? [])
            .filter((cv) => cv.value && cv.customField?.enabled !== false)
            .map((cv) => {
              const displayVal = displayCustomFieldValue(
                cv.value as string,
                cv.customField?.defaultKey,
                titleById,
              );

              return (
                <span
                  key={cv.id}
                  title={`${cv.customField?.name || t("customValues")}: ${displayVal}`}
                  className="text-xs font-medium px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 max-w-44 truncate"
                >
                  {cv.customField?.defaultKey === "story_points"
                    ? `${displayVal} SP`
                    : `${cv.customField?.name}: ${displayVal}`}
                </span>
              );
            })}
        </div>
      )}

      {/* Footer row: indicators & assignee */}
      {hasFooter && (
        <div className="flex items-center justify-between gap-2 text-muted-foreground pt-0.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            {showDue && due && (
              <span
                className={cn(
                  "flex items-center gap-1 text-xs",
                  isOverdue
                    ? "text-red-500 font-medium"
                    : isDueSoon
                      ? "text-orange-500"
                      : "text-muted-foreground",
                )}
              >
                <Calendar size={11} />
                {due.toLocaleDateString(dateLocale(locale), {
                  day: "2-digit",
                  month: "short",
                })}
              </span>
            )}
            {showSubtasks && (
              <span
                className={cn(
                  "flex items-center gap-1 text-xs",
                  subtaskDone === subtaskTotal
                    ? "text-primary"
                    : "text-muted-foreground",
                )}
              >
                <CheckSquare2 size={11} />
                {subtaskDone}/{subtaskTotal}
              </span>
            )}
            {blocked && (
              <span
                title={t("relationBlockedMark")}
                className="flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400"
              >
                <Lock size={11} aria-hidden />
                <span className="sr-only">{t("relationBlockedMark")}</span>
              </span>
            )}
            {show.activity && commentCount > 0 && (
              <span className="flex items-center gap-1 text-xs">
                <MessageSquare size={11} />
                {commentCount}
              </span>
            )}
            {show.activity && attachmentCount > 0 && (
              <span className="flex items-center gap-1 text-xs">
                <Paperclip size={11} />
                {attachmentCount}
              </span>
            )}
          </div>

          {/* Assignee & QA Avatars visible on card */}
          <div className="flex items-center gap-1 shrink-0 ml-auto">
            {show.people && task.qa && (
              <div
                title={t("qaPrefix", { name: task.qa.name ?? task.qa.email })}
                className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center ring-1 ring-background shadow-xs"
              >
                {getInitials(task.qa.name, task.qa.email)}
              </div>
            )}
            {show.people && task.assignee && (
              <div
                title={t("assigneePrefix", { name: task.assignee.name ?? task.assignee.email })}
                className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center ring-1 ring-background shadow-xs"
              >
                {getInitials(task.assignee.name, task.assignee.email)}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
