"use client";

import { useState } from "react";
import { MoreHorizontal, Trash2, CornerUpRight } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useBoardStore } from "../../store/useBoardStore";
import { TaskActionsProps } from "./TaskActions.types";
import { ConfirmModal } from "@/components/Shared/ModalDeleteConfirmation/ModalDeleteConfirmation";
import { useBoardAccess } from "../BoardAccess";
import { apiFetch } from "@/lib/apiClient";
import { enqueueAndSend } from "@/lib/local-first/outbox";
import { isLocalFirstEnabled } from "@/lib/local-first/flags";
import {
  readApiError,
  requiresAssigneeForList,
  resolveTaskErrorMessage,
} from "@/lib/statusTheme";

export function TaskActions({ taskId, listId }: TaskActionsProps) {
  const { canEdit } = useBoardAccess();
  const t = useTranslations("task");
  const tCommon = useTranslations("common");
  const removeTask = useBoardStore((s) => s.removeTask);
  const moveTask = useBoardStore((s) => s.moveTask);
  const lists = useBoardStore((s) => s.lists);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const otherLists = lists.filter((l) => l.id !== listId);
  if (!canEdit) return null;

  const handleMove = async (toListId: string) => {
    const fromList = lists.find((l) => l.id === listId);
    const originalIndex = fromList?.tasks.findIndex((t) => t.id === taskId) ?? -1;
    if (originalIndex === -1) return;

    const task = fromList?.tasks[originalIndex];
    const targetList = lists.find((l) => l.id === toListId);
    const assigneeId = task?.assigneeId ?? task?.assignee?.id ?? null;
    if (requiresAssigneeForList(targetList?.title, assigneeId)) {
      toast.error(t("assigneeRequiredForInProgress"));
      return;
    }

    const toIndex = targetList?.tasks.length ?? 0;

    setLoading(true);
    moveTask(taskId, listId, toListId, toIndex);
    const revert = () => {
      moveTask(taskId, toListId, listId, originalIndex);
      if (task) useBoardStore.getState().updateTask(listId, taskId, { completed: task.completed });
    };

    // El payload se construye desde el estado completo del store y no desde
    // las listas que ve la vista, que pueden venir filtradas: si no, un filtro
    // activo reordenaría las tareas ocultas.
    const items = useBoardStore
      .getState()
      .lists.flatMap((l) =>
        l.tasks.map((t, i) => ({ id: t.id, order: i, listId: l.id })),
      );

    const orderPayload = {
      items,
      movedTaskId: taskId,
      fromListId: listId,
      toListId,
    };

    try {
      const res = isLocalFirstEnabled()
        ? await enqueueAndSend({ method: "PATCH", path: "/api/tasks/updateOrder", body: orderPayload })
        : await apiFetch("/api/tasks/updateOrder", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(orderPayload),
          });
      // null = queued offline; optimistic UI already applied and will flush on reconnect.
      if (res && !res.ok) {
        const errBody = await readApiError(res);
        revert();
        toast.error(
          resolveTaskErrorMessage(errBody, {
            assigneeRequired: t("assigneeRequiredForInProgress"),
            fallback: t("moveError"),
          }),
        );
        return;
      }
      toast.success(t("movedTo", { title: targetList?.title ?? "" }));
    } catch {
      revert();
      toast.error(t("moveError"));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    setLoading(true);
    const res = await apiFetch(`/api/tasks/deleteTask/${taskId}`, { method: "DELETE" });
    if (res.ok) {
      removeTask(listId, taskId);
      toast.success(t("deleted"));
    } else {
      toast.error(t("deleteError"));
    }
    setLoading(false);
  };

  return (
    <>
    <ConfirmModal
      open={confirmDelete}
      title={t("deleteTitle")}
      description={t("deleteDescription")}
      confirmLabel={tCommon("delete")}
      loading={loading}
      onConfirm={handleDelete}
      onCancel={() => setConfirmDelete(false)}
    />
    <DropdownMenu>
      <DropdownMenuTrigger
        className="p-1 rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center pointer-coarse:opacity-100 hover:bg-muted transition"
        disabled={loading}
      >
        <MoreHorizontal size={14} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {otherLists.length > 0 && (
          <>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger disabled={loading}>
                <CornerUpRight size={14} />
                {t("moveToList")}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {otherLists.map((l) => (
                  <DropdownMenuItem
                    key={l.id}
                    onClick={() => handleMove(l.id)}
                    disabled={loading}
                    className="cursor-pointer"
                  >
                    {l.title}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setConfirmDelete(true)}
          disabled={loading}
        >
          <Trash2 size={14} />
          {t("deleteTicket")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    </>
  );
}
