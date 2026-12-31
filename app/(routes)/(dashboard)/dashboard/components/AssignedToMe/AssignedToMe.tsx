"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PANEL, SectionLabel } from "../SectionLabel";
import { toast } from "sonner";
import {
  isDoneStage,
  readApiError,
  requiresAssigneeForList,
  resolveTaskErrorMessage,
} from "@/lib/statusTheme";
import { useTranslations } from "next-intl";
import { AssignedTask, AssignedToMeProps } from "./AssignedToMe.types";
import { DashboardTaskRow } from "../DashboardTaskRow/DashboardTaskRow";
import { apiFetch } from "@/lib/apiClient";

function groupByBoard(tasks: AssignedTask[]) {
  const map = new Map<
    string,
    {
      boardId: string;
      boardTitle: string;
      tasks: AssignedTask[];
    }
  >();

  for (const task of tasks) {
    const { id, title } = task.list.board;
    if (!map.has(id)) {
      map.set(id, { boardId: id, boardTitle: title, tasks: [] });
    }
    map.get(id)!.tasks.push(task);
  }

  return Array.from(map.values());
}

export function AssignedToMe({ tasks: initialTasks, total, userId }: AssignedToMeProps) {
  const t = useTranslations("dashboard");
  const tTask = useTranslations("task");
  const router = useRouter();
  const [tasks, setTasks] = useState<AssignedTask[]>(initialTasks);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const handleStatusChange = async (task: AssignedTask, targetListId: string) => {
    const nextList = task.list.board.list?.find((l) => l.id === targetListId);
    const nextTitle = nextList?.title;
    if (!nextList || !nextTitle || targetListId === task.list.id) return;

    if (requiresAssigneeForList(nextTitle, task.assigneeId ?? null)) {
      toast.error(tTask("assigneeRequiredForInProgress"));
      return;
    }

    const prevTask = { ...task };
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              completed: isDoneStage(nextList),
              list: { ...t.list, id: targetListId, title: nextTitle },
            }
          : t,
      ),
    );

    setUpdatingTaskId(task.id);
    try {
      const res = await apiFetch(`/api/tasks/updateTask/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId: targetListId }),
      });
      if (!res.ok) {
        const errBody = await readApiError(res);
        setTasks((prev) => prev.map((item) => (item.id === task.id ? prevTask : item)));
        toast.error(
          resolveTaskErrorMessage(errBody, {
            assigneeRequired: tTask("assigneeRequiredForInProgress"),
            fallback: t("statusUpdateError"),
          }),
        );
        return;
      }
      toast.success(t("statusChanged", { title: nextTitle }));
    } catch {
      setTasks((prev) => prev.map((item) => (item.id === task.id ? prevTask : item)));
      toast.error(t("statusUpdateError"));
    } finally {
      setUpdatingTaskId(null);
    }
  };

  if (tasks.length === 0) {
    return (
      <section className={PANEL}>
        <SectionLabel>{t("assignedToMe")}</SectionLabel>
        <p className="py-6 text-sm text-muted-foreground">{t("noAssigned")}</p>
      </section>
    );
  }

  const groups = groupByBoard(tasks);

  return (
    <section className={PANEL}>
      <SectionLabel aside={t("taskCount", { count: Math.max(total, tasks.length) })}>{t("assignedToMe")}</SectionLabel>

      <div className="flex flex-col gap-4">
        {groups.map((group) => (
          <div key={group.boardId} className="flex flex-col gap-1.5">
            <Link
              href={`/board/${group.boardId}`}
              className="w-fit text-sm font-medium hover:text-brand transition-colors"
            >
              {group.boardTitle}
            </Link>
            <div className="flex flex-col gap-1.5">
              {group.tasks.map((task) => (
                <DashboardTaskRow
                  key={task.id}
                  task={task}
                  isAssignee={task.assigneeId === userId}
                  isCollab={Boolean(task.collaborators?.some((c) => c.userId === userId))}
                  isQa={task.qaId === userId}
                  lists={task.list.board.list ?? []}
                  updating={updatingTaskId === task.id}
                  onOpen={() =>
                    router.push(`/board/${task.list.board.id}?taskId=${task.id}`)
                  }
                  onOpenBoard={() => router.push(`/board/${task.list.board.id}`)}
                  onStatusChange={(listId) => handleStatusChange(task, listId)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {total > tasks.length && (
        <Link
          href="/dashboard/tasks"
          className="inline-flex min-h-8 w-fit items-center rounded-sm text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("viewAll", { count: total })}
        </Link>
      )}
    </section>
  );
}
