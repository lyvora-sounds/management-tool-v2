"use client";

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useBoardPolling } from "@/hooks/use-board-polling";
import { useBoardLocalFirst } from "@/hooks/use-board-local-first";
import { Progress } from "@/components/ui/progress";
import { enqueueAndSend } from "@/lib/local-first/outbox";
import { isLocalFirstEnabled } from "@/lib/local-first/flags";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type CollisionDetection,
} from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import type { TaskModel } from "@/lib/modelTypes";
import type { ListWithTasks, TaskWithLabels } from "../TaskCard/TaskCard.types";
import { useBoardStore } from "../../store/useBoardStore";
import { ListItem } from "../ListItem/ListItem";
import { CreateListForm } from "../CreateListForm/CreateListForm";
import { TaskModal } from "../TaskModal/TaskModal";
import { BoardContentProps } from "./BoardContent.types";
import { BoardAccessProvider } from "../BoardAccess";
import { BoardRelationsProvider, useBoardRelations } from "../BoardRelations";
import { SUGGEST_DEPENDENCIES_EVENT } from "@/lib/kikiEvents";
import { HierarchyStepsProvider } from "../TaskHierarchy/HierarchySteps";
import { BoardFilters } from "../BoardFilters/BoardFilters";
import { BoardFiltersState } from "../BoardFilters/BoardFilters.types";
import { BoardListView } from "../BoardListView/BoardListView";
import { clearObservabilityParams, hasObservabilityParams } from "@/lib/metrics/observabilityDashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { BoardRoadmap } from "../BoardRoadmap/BoardRoadmap";
import { LayoutList, Columns3, BarChart3, ChartGantt } from "lucide-react";
import { DEFAULT_FILTERS } from "./BoardContent.constants";
import { taskMatchesFilters } from "./taskMatchesFilters";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { boardTaskHref } from "@/lib/boardTaskUrl";
import type { BoardQuarterDto } from "@/lib/boardQuarters";
import {
  readApiError,
  resolveDragEndGuard,
  resolveTaskErrorMessage,
  shouldBlockDragOverList,
} from "@/lib/statusTheme";

const BoardObservability = lazy(() =>
  import("../BoardObservability/BoardObservability").then((m) => ({ default: m.BoardObservability })),
);

/**
 * The board's Kiki menu (in the header, outside this provider) asks for dependencies by event: show the roadmap,
 * where they are drawn, and ask. Nothing happens for people who cannot edit the board.
 */
export function SuggestDependenciesOnRequest({ canEdit, showRoadmap }: { canEdit: boolean; showRoadmap: () => void }) {
  const { suggest } = useBoardRelations();
  const latest = useRef({ suggest, showRoadmap });
  useEffect(() => {
    latest.current = { suggest, showRoadmap };
  });
  useEffect(() => {
    if (!canEdit) return;
    const onRequest = () => {
      latest.current.showRoadmap();
      void latest.current.suggest();
    };
    window.addEventListener(SUGGEST_DEPENDENCIES_EVENT, onRequest);
    return () => window.removeEventListener(SUGGEST_DEPENDENCIES_EVENT, onRequest);
  }, [canEdit]);
  return null;
}

export function BoardContent({
  lists: initialLists,
  boardId,
  boardKey,
  canManage,
  canEdit,
  boardUsers,
  memberCanAssign,
}: BoardContentProps) {
  const t = useTranslations("board");
  const tTask = useTranslations("task");
  useBoardPolling();
  useBoardLocalFirst({ boardId, initialLists });

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const taskIdParam = searchParams.get("taskId");

  const lists = useBoardStore((s) => s.lists);
  const epicsRevision = useBoardStore((s) => s.epicsRevision);
  const quartersRevision = useBoardStore((s) => s.quartersRevision);
  const setLists = useBoardStore((s) => s.setLists);
  const reorderLists = useBoardStore((s) => s.reorderLists);
  const moveTask = useBoardStore((s) => s.moveTask);

  const [activeTask, setActiveTask] = useState<TaskModel | null>(null);
  const [activeList, setActiveList] = useState<ListWithTasks | null>(null);
  const [dragOriginListId, setDragOriginListId] = useState<string | null>(null);
  const dragStartListsRef = useRef<ListWithTasks[] | null>(null);
  const [filters, setFilters] = useState<BoardFiltersState>(DEFAULT_FILTERS);
  const [view, setViewState] = useState<"kanban" | "list" | "roadmap" | "observability">(() =>
    hasObservabilityParams(new URLSearchParams(searchParams.toString())) ? "observability" : "kanban",
  );
  const setView = useCallback((next: typeof view) => {
    setViewState(next);
    if (next === "observability") return;
    const current = new URLSearchParams(window.location.search);
    if (!hasObservabilityParams(current)) return;
    const rest = clearObservabilityParams(current).toString();
    window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  }, []);
  const [epics, setEpics] = useState<{ id: string; title: string; color: string }[]>([]);
  const [boardQuarters, setBoardQuarters] = useState<BoardQuarterDto[]>([]);

  const effectiveLists = lists && lists.length > 0 ? lists : initialLists;

  const urlTaskEntry = useMemo(() => {
    if (!taskIdParam) return null;
    for (const list of effectiveLists) {
      const task = list.tasks.find((t) => t.id === taskIdParam);
      if (task) {
        return { task, listId: list.id, listTitle: list.title };
      }
    }
    return null;
  }, [effectiveLists, taskIdParam]);

  const handleCloseUrlModal = () => {
    router.replace(boardTaskHref(pathname, searchParams, null), { scroll: false });
  };

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/boards/${boardId}/epics`)
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!cancelled && Array.isArray(data?.epics)) setEpics(data.epics);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [boardId, initialLists, epicsRevision]);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/boards/${boardId}/quarters`)
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!cancelled && Array.isArray(data?.quarters)) {
          setBoardQuarters(data.quarters as BoardQuarterDto[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [boardId, quartersRevision]);

  const availableLabels = useMemo(() => {
    const map = new Map<string, { id: string; title: string; color: string }>();
    for (const list of lists) {
      for (const task of list.tasks) {
        for (const { label } of task.labels) {
          if (!map.has(label.id)) map.set(label.id, label);
        }
      }
    }
    return Array.from(map.values());
  }, [lists]);

  const availableQuarters = useMemo(
    () => [...boardQuarters.map((q) => q.key)].sort(),
    [boardQuarters],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );

  const listIds = useMemo(() => lists.map((l) => l.id), [lists]);

  // Moving a card to another list changes the height of both lists, so the nearest drop target can flip back and
  // forth while the pointer rests near the edge between them. Each flip moved the card again, which re-measured it,
  // which flipped the target again: React gave up with "Maximum update depth exceeded" (#185). For the frame after
  // a card changes list, the card itself is the target, so nothing moves twice (dnd-kit's own multi-list example).
  const movedToNewList = useRef(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      movedToNewList.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [lists]);
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    if (movedToNewList.current && args.active.data.current?.type === "task") return [{ id: args.active.id }];
    return closestCorners(args);
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    if (!canEdit) return;
    const { active } = event;
    const type = active.data.current?.type;
    if (type === "list") {
      const list = lists.find((l) => l.id === active.id);
      setActiveList(list ?? null);
    } else if (type === "task") {
      const task = active.data.current?.task as TaskWithLabels;
      const listId = active.data.current?.listId as string;
      dragStartListsRef.current = useBoardStore.getState().lists;
      setActiveTask(task ?? null);
      setDragOriginListId(listId);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!canEdit) return;
    const { active, over } = event;
    if (!over) return;
    const activeType = active.data.current?.type;
    const overType = over.data.current?.type;
    if (activeType !== "task") return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const sourceListId = active.data.current?.listId as string;
    let targetListId: string;

    if (overType === "list") {
      targetListId = overId;
    } else if (overType === "task") {
      targetListId = over.data.current?.listId as string;
    } else {
      return;
    }

    if (activeId === overId) return;

    // Solo un cambio de lista mueve la tarjeta mientras se arrastra. El orden dentro de una lista se aplica al
    // soltar (handleDragEnd): dnd-kit ya desplaza las tarjetas al arrastrar, y reordenar el estado en cada
    // movimiento hacía que el destino más cercano saltara de una tarjeta a otra sin fin.
    if (sourceListId === targetListId) return;

    const sourceList = lists.find((l) => l.id === sourceListId);
    const targetList = lists.find((l) => l.id === targetListId);
    if (!sourceList || !targetList) return;

    const taskIndex = sourceList.tasks.findIndex((t) => t.id === activeId);
    if (taskIndex === -1) return;

    const draggedTask = sourceList.tasks[taskIndex];
    const draggedAssigneeId = draggedTask.assigneeId ?? draggedTask.assignee?.id ?? null;
    if (
      shouldBlockDragOverList({
        targetListId,
        targetListTitle: targetList.title,
        dragOriginListId,
        assigneeId: draggedAssigneeId,
      })
    ) {
      return;
    }

    let newIndex = targetList.tasks.length;
    if (overType === "task") {
      const overIndex = targetList.tasks.findIndex((t) => t.id === overId);
      newIndex = overIndex >= 0 ? overIndex : targetList.tasks.length;
    }

    // Mutate state optimistically.
    // El orden de los argumentos importa: (tarea, lista origen, lista destino, índice).
    moveTask(activeId, sourceListId, targetListId, newIndex);
    // Back over its own column, the ticket keeps the completion it had when the drag began.
    if (targetListId === dragOriginListId) {
      const origin = dragStartListsRef.current?.find((l) => l.id === dragOriginListId)?.tasks.find((t) => t.id === activeId);
      if (origin) useBoardStore.getState().updateTask(targetListId, activeId, { completed: origin.completed });
    }
    active.data.current = { ...active.data.current, listId: targetListId };
    movedToNewList.current = true;
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    if (!canEdit) return;
    const { active, over } = event;
    const fromListId = dragOriginListId;
    const previousLists = dragStartListsRef.current;
    dragStartListsRef.current = null;
    setActiveTask(null);
    setActiveList(null);
    setDragOriginListId(null);
    if (!over) {
      if (previousLists) setLists(previousLists);
      return;
    }

    const activeType = active.data.current?.type;

    if (activeType === "list" && active.id !== over.id) {
      const oldIndex = lists.findIndex((l) => l.id === active.id);
      const newIndex = lists.findIndex((l) => l.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return;

      const newLists = arrayMove(lists, oldIndex, newIndex);
      reorderLists(oldIndex, newIndex);

      const listPayload = {
        boardId,
        lists: newLists.map((l, index) => ({ id: l.id, order: index })),
      };
      if (isLocalFirstEnabled()) {
        await enqueueAndSend({ method: "PATCH", path: "/api/lists/updateOrder", body: listPayload });
      } else {
        await apiFetch("/api/lists/updateOrder", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(listPayload),
        });
      }
    }

    if (activeType === "task") {
      const activeId = active.id as string;
      const currentListId = active.data.current?.listId as string;
      const overType = over.data.current?.type;
      const intendedListId =
        overType === "list"
          ? (over.id as string)
          : overType === "task"
            ? (over.data.current?.listId as string)
            : currentListId;

      const storeListsBeforeDrop = useBoardStore.getState().lists;
      const intendedTargetList = storeListsBeforeDrop.find((l) => l.id === intendedListId);
      const currentTask = storeListsBeforeDrop
        .flatMap((l) => l.tasks)
        .find((task) => task.id === activeId);
      const taskAssigneeId = currentTask?.assigneeId ?? currentTask?.assignee?.id ?? null;

      const dragEndDecision = resolveDragEndGuard({
        fromListId,
        currentListId,
        intendedListId,
        intendedListTitle: intendedTargetList?.title,
        assigneeId: taskAssigneeId,
      });

      if (dragEndDecision === "restore-origin") {
        if (previousLists) setLists(previousLists);
        return;
      }

      if (dragEndDecision === "block-assignee-required") {
        if (previousLists) setLists(previousLists);
        toast.error(tTask("assigneeRequiredForInProgress"));
        return;
      }

      // Dropped on another card of its own list: put it in that card's place.
      if (over.data.current?.type === "task" && over.id !== activeId && over.data.current?.listId === currentListId) {
        const list = useBoardStore.getState().lists.find((l) => l.id === currentListId);
        const from = list?.tasks.findIndex((t) => t.id === activeId) ?? -1;
        const to = list?.tasks.findIndex((t) => t.id === over.id) ?? -1;
        if (from !== -1 && to !== -1 && from !== to) moveTask(activeId, currentListId, currentListId, to);
      }

      const latestLists = useBoardStore.getState().lists;
      const targetList = latestLists.find((l) => l.id === currentListId);
      if (!targetList) return;

      const taskUpdates = latestLists.flatMap((list) =>
        list.tasks.map((task, i) => ({
          id: task.id,
          order: i,
          listId: list.id,
        })),
      );

      const orderPayload = {
        items: taskUpdates,
        movedTaskId: activeId,
        fromListId,
        toListId: currentListId,
      };
      try {
        const res = isLocalFirstEnabled()
          ? await enqueueAndSend({ method: "PATCH", path: "/api/tasks/updateOrder", body: orderPayload })
          : await apiFetch("/api/tasks/updateOrder", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(orderPayload),
            });
        if (res && !res.ok) {
          const errBody = await readApiError(res);
          if (previousLists) setLists(previousLists);
          toast.error(
            resolveTaskErrorMessage(errBody, {
              assigneeRequired: tTask("assigneeRequiredForInProgress"),
              fallback: tTask("moveError"),
            }),
          );
        }
      } catch {
        if (previousLists) setLists(previousLists);
        toast.error(tTask("moveError"));
      }
    }
  };

  const defaultEpic = filters.epicId === "all" ? null : (epics.find((epic) => epic.id === filters.epicId) ?? null);
  const filteredLists = useMemo(() => {
    return lists.map((list) => ({
      ...list,
      tasks: list.tasks.filter((task) => taskMatchesFilters(task, filters)),
    }));
  }, [lists, filters]);

  const totalTasks = lists.reduce((acc, l) => acc + l.tasks.length, 0);
  const doneTasks = lists.reduce(
    (acc, l) => acc + l.tasks.filter((t) => t.completed).length,
    0,
  );
  const progress =
    totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);

  return (
    <BoardAccessProvider canEdit={canEdit} boardKey={boardKey}>
      <BoardRelationsProvider boardId={boardId}>
      <SuggestDependenciesOnRequest canEdit={canEdit} showRoadmap={() => setView("roadmap")} />
      <HierarchyStepsProvider lists={effectiveLists}>
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center gap-2">
        <BoardFilters
          filters={filters}
          onChange={setFilters}
          availableLabels={availableLabels}
          availableEpics={epics}
          availableQuarters={availableQuarters}
          availableMembers={boardUsers}
        />
        <div data-tour="view-toggle" className="flex items-center gap-1 ml-auto shrink-0">
          <Button
            variant={view === "kanban" ? "secondary" : "ghost"}
            size="icon"
            onClick={() => setView("kanban")}
            title={t("kanbanView")}
          >
            <Columns3 size={16} />
          </Button>
          <Button
            variant={view === "list" ? "secondary" : "ghost"}
            size="icon"
            onClick={() => setView("list")}
            title={t("listView")}
          >
            <LayoutList size={16} />
          </Button>
          <Button
            variant={view === "roadmap" ? "secondary" : "ghost"}
            size="icon"
            onClick={() => setView("roadmap")}
            title={t("roadmapView")}
            aria-label={t("roadmapView")}
            aria-pressed={view === "roadmap"}
            data-testid="roadmap-view-button"
          >
            <ChartGantt size={16} />
          </Button>
          <Button
            variant={view === "observability" ? "secondary" : "ghost"}
            size="icon"
            onClick={() => setView("observability")}
            title={t("observabilityView")}
            data-testid="observability-view-button"
          >
            <BarChart3 size={16} />
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      {totalTasks > 0 && (
        <div className="flex items-center gap-3">
          <Progress className="flex-1" value={progress} />
          <span className="text-xs text-muted-foreground tabular-nums shrink-0">
            {t("completedProgress", { done: doneTasks, total: totalTasks })}
          </span>
        </div>
      )}

      {view === "observability" && (
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <BoardObservability
            boardId={boardId}
            boardKey={boardKey}
            boardUsers={boardUsers}
            canManage={canManage}
            lists={effectiveLists}
            epics={epics}
          />
        </Suspense>
      )}

      {view === "roadmap" && (
        <BoardRoadmap lists={filteredLists} boardUsers={boardUsers} epics={epics} boardQuarters={boardQuarters} />
      )}

      {view === "list" && (
        <BoardListView
          lists={filteredLists}
          boardId={boardId}
          canManage={canManage}
          boardUsers={boardUsers}
          memberCanAssign={memberCanAssign}
        />
      )}

      {view === "kanban" && (
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={lists.map((l) => l.id)}
            strategy={horizontalListSortingStrategy}
          >
            <div data-tour="board-lists" className="flex gap-4 overflow-x-auto pb-4 items-start">
              {lists.length === 0 && (
                <div className="flex flex-col items-center justify-center gap-2 w-64 py-10 rounded-xl border-2 border-dashed border-border/50 text-muted-foreground/60 shrink-0 select-none">
                  <Columns3 size={20} />
                  <p className="text-xs text-center leading-relaxed">
                    {t("emptyLists")}
                    <br />
                    {t("emptyListsHint")}
                  </p>
                </div>
              )}
              {filteredLists.map((list) => (
                <ListItem
                  key={list.id}
                  list={list}
                  boardId={boardId}
                  canManage={canManage}
                  boardUsers={boardUsers}
                  memberCanAssign={memberCanAssign}
                  boardQuarters={boardQuarters}
                  defaultEpic={defaultEpic}
                />
              ))}
              {canEdit && <CreateListForm boardId={boardId} />}
            </div>
          </SortableContext>

          <DragOverlay>
            {activeTask && (
              <div className="bg-background rounded-lg px-3 py-2 shadow-md border text-sm rotate-2 opacity-95">
                {activeTask.title}
              </div>
            )}
            {activeList && (
              <div className="bg-muted rounded-xl w-64 p-3 shadow-md opacity-95">
                <h3 className="font-semibold text-sm">{activeList.title}</h3>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}

      {urlTaskEntry && (
        <TaskModal
          key={urlTaskEntry.task.id}
          task={urlTaskEntry.task}
          listId={urlTaskEntry.listId}
          listTitle={urlTaskEntry.listTitle}
          boardId={boardId}
          open={Boolean(urlTaskEntry)}
          onClose={handleCloseUrlModal}
          canManage={canManage}
          boardUsers={boardUsers}
          memberCanAssign={memberCanAssign}
          boardQuarters={boardQuarters}
        />
      )}
    </div>
      </HierarchyStepsProvider>
      </BoardRelationsProvider>
    </BoardAccessProvider>
  );
}
