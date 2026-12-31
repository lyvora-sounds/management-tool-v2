"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { CLAUDE_APPLIED_EVENT, type ClaudeAppliedDetail } from "@/lib/claudeAgent";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDot,
  Flag,
  GitPullRequest,
  Globe,
  Layers,
  Link2,
  MessageSquare,
  Palette,
  Paperclip,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  UserPen,
  User,
  Users,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Keyboard, Maximize2, Minimize2 } from "lucide-react";
import { ShortcutsHelp } from "./ShortcutsHelp";
import { useTicketCommands, type TicketCommand } from "@/store/useTicketCommands";
import { useBoardsStore } from "@/store/useBoardsStore";
import { copyToClipboard } from "@/lib/copyText";
import { ASK_KIKI_EVENT } from "../TaskComments/TaskComments.constants";
import { PRIORITIES } from "../TaskPriority/TaskPriority.constants";
import { isTypingTarget, ticketShortcutFor, TICKET_SHORTCUT_KEYS, type TicketShortcut } from "@/lib/shortcuts";
import { useShortcutsEnabled } from "@/lib/useShortcutsEnabled";
import { AddPropertyMenu, type AddPropertyItem } from "./AddPropertyMenu";
import { TaskRelations } from "./TaskRelations";
import { useBoardRelations } from "../BoardRelations";
import { TaskDescriptionView } from "./TaskDescriptionView";
import type { EmptyCustomField } from "../TaskCustomFields/TaskCustomFields";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useBoardStore } from "../../store/useBoardStore";
import { TaskDatePicker } from "../TaskDatePicker/TaskDatePicker";
import { TaskTimeline } from "../TaskTimeline/TaskTimeline";
import { TaskLabels } from "../TaskLabels/TaskLabels";
import { TaskComments } from "../TaskComments/TaskComments";
import { PROPERTY_VALUE, PropertyRow } from "./PropertyRow";
import { focusPropertyControl } from "./focusPropertyControl";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  TaskAttachments,
} from "../TaskAttachments/TaskAttachments";
import { TaskDescriptionEditor } from "../TaskDescriptionEditor/TaskDescriptionEditor";
import { TaskAssignee } from "../TaskAssignee/TaskAssignee";
import { TaskCollaborators } from "../TaskCollaborators/TaskCollaborators";
import { TaskQa } from "../TaskQa/TaskQa";
import { TaskCodeReviewer } from "../TaskCodeReviewer/TaskCodeReviewer";
import { TaskReporter } from "../TaskReporter/TaskReporter";
import { TaskSubtasks } from "../TaskSubtasks/TaskSubtasks";
import { TaskPriority } from "../TaskPriority/TaskPriority";
import { TaskAiImprove } from "../TaskAiImprove/TaskAiImprove";
import { KikiTicketMenu, type KikiTicketAction } from "./KikiTicketMenu";
import { IMPROVE_TICKET_EVENT } from "@/lib/kikiEvents";
import { TaskShareModal } from "../TaskShareModal/TaskShareModal";
import { TicketSheetBar } from "./TicketSheetBar";
import { TaskCustomFields } from "../TaskCustomFields/TaskCustomFields";
import { TaskHierarchy } from "../TaskHierarchy/TaskHierarchy";
import { FieldGroupInfoHint } from "../FieldGroupInfoHint/FieldGroupInfoHint";
import { CalendarColorSwatches } from "@/components/Shared/CalendarColorSwatches";
import { hierarchyNodesFromLists } from "../TaskHierarchy/hierarchyNodes";
import type { Priority } from "../TaskPriority/TaskPriority.constants";
import type { LabelModel } from "@/lib/modelTypes";
import type { BoardUser, TaskCollaborator } from "../TaskCard/TaskCard.types";
import { TaskModalProps } from "./TaskModal.types";
import { toast } from "sonner";
import { TaskDevelopment } from "./TaskDevelopment";
import { TaskFollow } from "./TaskFollow";
import { TaskStateAge } from "./TaskStateAge";
import { FieldGroupToggle, useFieldGroups } from "./fieldGroups";
import { formatTicketDescriptionHtml } from "@/lib/ticketDescriptionHtml";
import { toggleTaskItem } from "@/lib/taskListHtml";
import { formatTicketKey } from "@/lib/ticketLinks";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  getStatusTheme,
  isDoneStage,
  readApiError,
  requiresAssigneeForList,
  resolveTaskErrorMessage,
  targetListForCompletion,
} from "@/lib/statusTheme";
import { useBoardAccess } from "../BoardAccess";
import {
  assignmentMismatch,
  formatQuarterOptionLabel,
  toQuarterRanges,
  type BoardQuarterDto,
} from "@/lib/boardQuarters";
import { ChoiceSelect } from "@/components/ui/choice-select";

type DescriptionLanguage = "en" | "es" | "tl";

export function TaskModal({
  task,
  listId,
  listTitle,
  boardId,
  open,
  onClose,
  canManage,
  boardUsers,
  memberCanAssign,
  boardQuarters = [],
}: TaskModalProps) {
  const { canEdit, boardKey } = useBoardAccess();
  const locale = useLocale();
  const t = useTranslations("task");
  const tBoard = useTranslations("board");
  const tCommon = useTranslations("common");
  const tLabels = useTranslations("labels");
  const tPriority = useTranslations("priority");
  const tQuarters = useTranslations("quarters");
  const lists = useBoardStore((s) => s.lists);
  const updateTask = useBoardStore((s) => s.updateTask);
  const addSubtask = useBoardStore((s) => s.addSubtask);
  const moveTask = useBoardStore((s) => s.moveTask);
  const router = useRouter();
  const hierarchyNodes = useMemo(() => hierarchyNodesFromLists(lists), [lists]);

  // Flat list of all tasks across all lists for navigation
  const allTasks =
    lists.length > 0
      ? lists.flatMap((l) =>
          l.tasks.map((t) => ({ task: t, listId: l.id, listTitle: l.title })),
        )
      : [{ task, listId, listTitle }];

  // Current navigation state — starts at the task that opened the modal
  const [currentTask, setCurrentTask] = useState(task);
  const [currentListId, setCurrentListId] = useState(listId);
  const [currentListTitle, setCurrentListTitle] = useState(listTitle);

  useEffect(() => {
    if (task) {
      setCurrentTask(task);
      setCurrentListId(listId);
      setCurrentListTitle(listTitle);
    }
  }, [task, listId, listTitle]);

  const currentIndex = allTasks.findIndex((e) => e.task.id === currentTask.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < allTasks.length - 1;

  // Local editing state — all initialized from currentTask
  const [title, setTitle] = useState(currentTask.title);
  const [savedTitle, setSavedTitle] = useState(currentTask.title);
  const [savedDescription, setSavedDescription] = useState(
    currentTask.description ?? "",
  );
  const [completed, setCompleted] = useState(currentTask.completed);
  const [currentStartDate, setCurrentStartDate] = useState<Date | null>(
    currentTask.startDate ?? null,
  );
  const [currentDueDate, setCurrentDueDate] = useState<Date | null>(
    currentTask.dueDate ?? null,
  );
  const [activeLabels, setActiveLabels] = useState<{ label: LabelModel }[]>(
    currentTask.labels,
  );
  const [assignee, setAssignee] = useState<BoardUser | null | undefined>(
    currentTask.assignee,
  );
  const [qa, setQa] = useState<BoardUser | null | undefined>(
    currentTask.qa,
  );
  const [codeReviewer, setCodeReviewer] = useState<BoardUser | null | undefined>(
    currentTask.codeReviewer,
  );
  const [reporter, setReporter] = useState<BoardUser | null | undefined>(
    currentTask.reporter,
  );
  const [collaborators, setCollaborators] = useState<TaskCollaborator[]>(
    currentTask.collaborators ?? [],
  );
  const [priority, setPriority] = useState<Priority | null>(
    (currentTask.priority as Priority) ?? null,
  );
  const [currentEpicId, setCurrentEpicId] = useState<string | null>(
    currentTask.epicId ?? null,
  );
  const [currentQuarter, setCurrentQuarter] = useState<string>(
    currentTask.quarter ?? "",
  );
  const [currentDeadlineKind, setCurrentDeadlineKind] = useState<"date" | "eoq">(
    currentTask.deadlineKind ?? "date",
  );
  const [calendarColor, setCalendarColor] = useState<string | null>(
    currentTask.calendarColor ?? null,
  );
  const [descriptionLanguage, setDescriptionLanguage] =
    useState<DescriptionLanguage>(
      locale === "es" || locale === "tl" ? locale : "en",
    );
  const [epics, setEpics] = useState<{ id: string; title: string; color: string }[]>([]);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const [editingTitle, setEditingTitle] = useState(false);
  const [editingDescription, setEditingDescription] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mobileTab, setMobileTab] = useState<"details" | "comments">("details");
  const fieldGroups = useFieldGroups();
  // Focus mode hides the properties and the comments column so only the title and the description are left.
  const [focusMode, setFocusMode] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const shortcutsOn = useShortcutsEnabled();
  if (!open && focusMode) setFocusMode(false);

  // Comments live in the main column, under the description. The header button and the C shortcut take the person there.
  const [liveCounts, setLiveCounts] = useState<Record<string, number>>({});
  const commentCount = liveCounts[currentTask.id] ?? (currentTask._count?.comments ?? 0);
  const wide = useMediaQuery("(min-width: 640px)");
  const focusComments = useCallback(() => {
    const activity = document.getElementById("ticket-activity");
    activity?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => activity?.querySelector<HTMLTextAreaElement>("textarea")?.focus({ preventScroll: true }), 250);
  }, []);
  const handleCountChange = useCallback(
    (count: number) => setLiveCounts((prev) => (prev[currentTask.id] === count ? prev : { ...prev, [currentTask.id]: count })),
    [currentTask.id],
  );

  // Properties the person added from the menu in this ticket, and the custom fields still empty (reported by the
  // custom fields themselves). A property is drawn when it has a value or was added; the menu offers the rest.
  const [added, setAdded] = useState<{ id: string; keys: string[] }>({ id: currentTask.id, keys: [] });
  const addedKeys = added.id === currentTask.id ? added.keys : [];
  const isShown = (key: string) => addedKeys.includes(key);
  const [emptyCustom, setEmptyCustom] = useState<EmptyCustomField[]>([]);
  // Same list, same state: the custom fields report on every change and must not cause a render when nothing changed.
  const handleEmptyCustom = useCallback(
    (fields: EmptyCustomField[]) =>
      setEmptyCustom((prev) =>
        prev.length === fields.length && prev.every((field, index) => field.id === fields[index]?.id) ? prev : fields,
      ),
    [],
  );
  // Attachments live in their own component; it reports how many files there are so the menu knows what to offer.
  const [hasRelations, setHasRelations] = useState(false);
  const handleRelationCount = useCallback((count: number) => setHasRelations(count > 0), []);
  const { refresh: refreshBoardRelations } = useBoardRelations();
  const [hasAttachments, setHasAttachments] = useState(false);
  const handleAttachmentCount = useCallback((count: number) => setHasAttachments(count > 0), []);
  const canAssignPeople = canManage || memberCanAssign;
  const addItems: AddPropertyItem[] = !canEdit
    ? []
    : [
        ...(epics.length > 0 && !currentEpicId && !isShown("epic")
          ? [{ key: "epic", label: tBoard("epicFilter"), icon: <Layers size={14} />, group: "ticket" as const }]
          : []),
        ...(!currentQuarter && !isShown("quarter")
          ? [{ key: "quarter", label: t("quarterLabel"), icon: <Calendar size={14} />, group: "ticket" as const }]
          : []),
        ...(!currentStartDate && !currentDueDate && !isShown("dates")
          ? [{ key: "dates", label: t("dates"), icon: <Calendar size={14} />, group: "ticket" as const }]
          : []),
        ...(activeLabels.length === 0 && !isShown("labels")
          ? [{ key: "labels", label: tLabels("title"), icon: <Tag size={14} />, group: "ticket" as const }]
          : []),
        ...(canAssignPeople && !reporter && !isShown("reporter")
          ? [{ key: "reporter", label: t("reporterLabel"), icon: <Flag size={14} />, group: "ticket" as const }]
          : []),
        ...(canAssignPeople && collaborators.length === 0 && !isShown("collaborators")
          ? [{ key: "collaborators", label: t("collaborators"), icon: <Users size={14} />, group: "ticket" as const }]
          : []),
        ...(canAssignPeople && !qa && !isShown("qa")
          ? [{ key: "qa", label: t("qaLabel"), icon: <ShieldCheck size={14} />, group: "ticket" as const }]
          : []),
        ...(canAssignPeople && !codeReviewer && !isShown("codeReviewer")
          ? [{ key: "codeReviewer", label: t("codeReviewerLabel"), icon: <GitPullRequest size={14} />, group: "ticket" as const }]
          : []),
        ...(!hasAttachments && !isShown("attach")
          ? [{ key: "attach", label: t("attach"), icon: <Paperclip size={14} />, group: "ticket" as const }]
          : []),
        ...(!hasRelations && !isShown("relations")
          ? [{ key: "relations", label: t("relations"), icon: <Link2 size={14} />, group: "ticket" as const }]
          : []),
        ...emptyCustom
          .filter((field) => !isShown(`cf:${field.id}`))
          .map((field) => ({ key: `cf:${field.id}`, label: field.name, icon: <SlidersHorizontal size={14} />, group: "custom" as const })),
      ];
  // Focuses a property's control once it is on screen, and opens its picker when it is a button or a select. The
  // control may only appear on the next render (a property just added, a tab just shown), hence the short wait.
  const focusProperty = (key: string) => {
    // A control inside a closed group cannot take focus: open the groups first.
    fieldGroups.openAll();
    window.setTimeout(() => focusPropertyControl(key), 150);
  };

  // The phone's bottom bar.
  const sheetComment = () => {
    setMobileTab("comments");
    window.setTimeout(() => document.querySelector<HTMLTextAreaElement>("#ticket-activity textarea")?.focus(), 150);
  };
  const sheetAssign = () => {
    setMobileTab("details");
    focusProperty("assignee");
  };

  const addProperty = (key: string) => {
    setAdded((prev) => {
      const keys = prev.id === currentTask.id ? prev.keys : [];
      return { id: currentTask.id, keys: keys.includes(key) ? keys : [...keys, key] };
    });
    focusProperty(key);
  };

  const removeProperty = async (key: string) => {
    setAdded((prev) => ({
      id: currentTask.id,
      keys: (prev.id === currentTask.id ? prev.keys : []).filter((k) => k !== key),
    }));
    const post = (path: string, body: object) =>
      apiFetch(`/api/tasks/${currentTask.id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    if (key === "epic") {
      if (currentEpicId) await saveEpic(null);
    } else if (key === "quarter") {
      if (currentQuarter) await saveQuarter("none");
    } else if (key === "dates") {
      // CAL-E01: timeline is mandatory — clearing dates is blocked.
      toast.error(t("timelineRequired"));
      return;
    } else if (key === "labels") {
      const ids = activeLabels.map(({ label }) => label.id);
      setActiveLabels([]);
      updateTask(currentListId, currentTask.id, { labels: [] });
      // The labels endpoint toggles one label at a time.
      for (const labelId of ids) await post("labels", { labelId });
    } else if (key === "reporter") {
      setReporter(null);
      updateTask(currentListId, currentTask.id, { reporter: null, reporterId: null });
      await post("reporter", { reporterId: null });
    } else if (key === "qa") {
      setQa(null);
      updateTask(currentListId, currentTask.id, { qa: null, qaId: null });
      await post("qa", { qaId: null });
    } else if (key === "codeReviewer") {
      setCodeReviewer(null);
      updateTask(currentListId, currentTask.id, { codeReviewer: null, codeReviewerId: null });
      await post("codeReviewer", { codeReviewerId: null });
    } else if (key === "collaborators") {
      const ids = collaborators.map((collaborator) => collaborator.user.id);
      setCollaborators([]);
      updateTask(currentListId, currentTask.id, { collaborators: [] });
      for (const collaboratorId of ids) await post("collaborators", { collaboratorId });
    }
  };

  // Load board Epics
  useEffect(() => {
    if (open) {
      apiFetch(`/api/boards/${boardId}/epics`)
        .then((res) => res.json())
        .then((data) => setEpics(data.epics || []))
        .catch(() => {});
    }
  }, [open, boardId]);

  // A person applied a proposal of Claude: show the new description, and the new tickets on the board.
  useEffect(() => {
    const onApplied = (event: Event) => {
      const detail = (event as CustomEvent<ClaudeAppliedDetail>).detail;
      if (detail.taskId !== currentTask.id) return;
      if (detail.description !== null) {
        setSavedDescription(detail.description);
        updateTask(currentListId, currentTask.id, { description: detail.description });
      }
      if (detail.tickets) router.refresh();
    };
    window.addEventListener(CLAUDE_APPLIED_EVENT, onApplied);
    return () => window.removeEventListener(CLAUDE_APPLIED_EVENT, onApplied);
  }, [currentTask.id, currentListId, updateTask, router]);

  // Reset all local state when navigating to a different task
  useEffect(() => {
    const t = setTimeout(() => {
      setTitle(currentTask.title);
      setSavedTitle(currentTask.title);
      setSavedDescription(currentTask.description ?? "");
      setCompleted(currentTask.completed);
      setCurrentStartDate(currentTask.startDate ?? null);
      setCurrentDueDate(currentTask.dueDate ?? null);
      setCurrentDeadlineKind(currentTask.deadlineKind ?? "date");
      setActiveLabels(currentTask.labels);
      setAssignee(currentTask.assignee);
      setQa(currentTask.qa);
      setCodeReviewer(currentTask.codeReviewer);
      setReporter(currentTask.reporter);
      setCollaborators(currentTask.collaborators ?? []);
      setPriority((currentTask.priority as Priority) ?? null);
      setCurrentEpicId(currentTask.epicId ?? null);
      setCurrentQuarter(currentTask.quarter ?? "");
      setCalendarColor(currentTask.calendarColor ?? null);
      setEditingTitle(false);
      setEditingDescription(false);
    }, 0);
    return () => clearTimeout(t);
  }, [currentTask.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = (index: number) => {
    const entry = allTasks[index];
    if (!entry) return;
    setCurrentTask(entry.task);
    setCurrentListId(entry.listId);
    setCurrentListTitle(entry.listTitle);
  };

  // One-letter shortcuts: each opens the same picker its control opens, so there is a single way to change a value.
  // A property that is not on the ticket yet is added first (as the "Add property" menu does).
  const showProperty = (key: string, hasValue: boolean) => {
    setFocusMode(false);
    setMobileTab("details");
    if (hasValue || isShown(key)) focusProperty(key);
    else addProperty(key);
  };
  const runShortcut = (shortcut: TicketShortcut): boolean => {
    if (shortcut === "help") {
      setHelpOpen(true);
      return true;
    }
    if (shortcut === "focus") {
      setFocusMode((on) => !on);
      return true;
    }
    if (shortcut === "comments") {
      if (!window.matchMedia("(min-width: 640px)").matches) return false;
      setFocusMode(false);
      focusComments();
      return true;
    }
    // The rest change the ticket: people who can only read it have nothing to open.
    if (!canEdit) return false;
    if (shortcut === "assign") showProperty("assignee", true);
    else if (shortcut === "priority") showProperty("priority", true);
    else if (shortcut === "state") showProperty("state", true);
    else if (shortcut === "label") showProperty("labels", activeLabels.length > 0);
    else if (shortcut === "dueDate") showProperty("dates", Boolean(currentStartDate || currentDueDate));
    return true;
  };
  // The key listener below is set up once per ticket; it calls the latest version of the shortcut logic.
  const runShortcutRef = useRef(runShortcut);
  useEffect(() => {
    runShortcutRef.current = runShortcut;
  });

  // Keyboard navigation (← →) and shortcuts when not editing text
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (editingTitle || editingDescription) return;
      // A picker, the share dialog or this help sit on top of the ticket: the keys belong to them.
      const layer = (e.target as HTMLElement | null)?.closest?.('[role="dialog"], [role="alertdialog"]');
      if (layer && !layer.hasAttribute("data-ticket-modal")) return;
      const shortcut = shortcutsOn ? ticketShortcutFor(e) : null;
      if (shortcut) {
        // Captured and stopped: a closed select would otherwise also take the letter as a search for an option.
        if (runShortcutRef.current(shortcut)) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key === "ArrowLeft" && hasPrev) {
        const entry = allTasks[currentIndex - 1];
        if (entry) {
          setCurrentTask(entry.task);
          setCurrentListId(entry.listId);
          setCurrentListTitle(entry.listTitle);
        }
      }
      if (e.key === "ArrowRight" && hasNext) {
        const entry = allTasks[currentIndex + 1];
        if (entry) {
          setCurrentTask(entry.task);
          setCurrentListId(entry.listId);
          setCurrentListTitle(entry.listTitle);
        }
      }
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [
    open,
    editingTitle,
    editingDescription,
    hasPrev,
    hasNext,
    currentIndex,
    allTasks,
    shortcutsOn,
  ]);

  const handleMoveToList = async (targetListId: string) => {
    if (!canEdit) return;
    if (targetListId === currentListId) return;
    const targetList = lists.find((l) => l.id === targetListId);
    if (!targetList) return;

    const effectiveAssigneeId =
      assignee === undefined ? (currentTask.assigneeId ?? null) : (assignee?.id ?? null);
    if (requiresAssigneeForList(targetList.title, effectiveAssigneeId)) {
      toast.error(t("assigneeRequiredForInProgress"));
      return;
    }

    const prevListId = currentListId;
    const prevListTitle = currentListTitle;
    const prevCompleted = completed;
    const prevList = lists.find((l) => l.id === prevListId);
    const prevIndex = prevList?.tasks.findIndex((item) => item.id === currentTask.id) ?? 0;

    const isDone = isDoneStage(targetList);
    moveTask(
      currentTask.id,
      prevListId,
      targetListId,
      targetList.tasks.length,
    );
    setCurrentListId(targetListId);
    setCurrentListTitle(targetList.title);
    if (isDone !== prevCompleted) {
      setCompleted(isDone);
      updateTask(targetListId, currentTask.id, { completed: isDone });
    }

    const revert = () => {
      moveTask(currentTask.id, targetListId, prevListId, Math.max(0, prevIndex));
      setCurrentListId(prevListId);
      setCurrentListTitle(prevListTitle);
      setCompleted(prevCompleted);
      updateTask(prevListId, currentTask.id, { completed: prevCompleted });
    };

    try {
      const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId: targetListId }),
      });
      if (res.ok) {
        toast.success(t("movedTo", { title: targetList.title }));
      } else {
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
  };

  const saveCalendarColor = async (nextColor: string | null) => {
    if (!canEdit) return;
    const prev = calendarColor;
    setCalendarColor(nextColor);
    updateTask(currentListId, currentTask.id, { calendarColor: nextColor });
    try {
      const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarColor: nextColor }),
      });
      if (!res.ok) {
        throw new Error("calendar_color_failed");
      }
    } catch {
      setCalendarColor(prev);
      updateTask(currentListId, currentTask.id, { calendarColor: prev });
      toast.error(t("calendarColorError"));
    }
  };

  // What the command palette (Cmd/Ctrl+K) can do to this ticket. The palette asks for the list when it draws, so the
  // commands always reflect the ticket as it is; the saving is the same the controls do.
  const ownUserId = useBoardsStore((state) => state.ownUserId);
  /** Opens the comment box (it may be hidden by focus mode, a closed panel or the phone's tabs) and starts a message to Kiki. */
  const askKiki = (prompt?: string) => {
    setFocusMode(false);
    if (window.matchMedia("(min-width: 640px)").matches) focusComments();
    else setMobileTab("comments");
    // The composer is in the panel that may only now be drawn.
    window.setTimeout(() => window.dispatchEvent(new CustomEvent(ASK_KIKI_EVENT, { detail: { prompt } })), 150);
  };
  const askKikiFor = (kind: "propose_subtasks" | "answer_comment" | "suggest_priority") =>
    askKiki(t(kind === "propose_subtasks" ? "kikiPromptSubtasks" : kind === "answer_comment" ? "kikiPromptReply" : "kikiPromptPriority"));

  const chooseKikiAction = (action: KikiTicketAction) => {
    if (action === "improve") window.dispatchEvent(new CustomEvent(IMPROVE_TICKET_EVENT));
    else if (action === "ask") askKiki();
    else if (action === "summarize") askKiki(t("kikiPromptSummarize"));
    else askKikiFor(action);
  };

  const buildCommands = (): TicketCommand[] => {
    const commands: TicketCommand[] = [];
    const me = boardUsers.find((user) => user.id === ownUserId);
    if (canEdit && me && (canManage || memberCanAssign) && assignee?.id !== me.id) {
      commands.push({
        id: "assign-me",
        label: t("commandAssignMe"),
        keywords: "assign assignee me asignar yo",
        run: async () => {
          const previous = assignee;
          setAssignee(me);
          updateTask(currentListId, currentTask.id, { assignee: me, assigneeId: me.id });
          const res = await apiFetch(`/api/tasks/${currentTask.id}/assignee`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ assigneeId: me.id }),
          });
          if (!res.ok) {
            setAssignee(previous ?? null);
            updateTask(currentListId, currentTask.id, { assignee: previous ?? null, assigneeId: previous?.id ?? null });
            toast.error(t("commandAssignMeError"));
          }
        },
      });
    }
    if (canEdit) {
      for (const list of lists) {
        if (list.id === currentListId) continue;
        commands.push({
          id: `move:${list.id}`,
          label: t("commandMoveTo", { list: list.title }),
          keywords: "move status column mover estado",
          run: () => handleMoveToList(list.id),
        });
      }
      for (const option of [...PRIORITIES, null]) {
        if ((option?.value ?? null) === priority) continue;
        const label = option ? tPriority(option.value) : tPriority("none");
        commands.push({
          id: `priority:${option?.value ?? "none"}`,
          label: t("commandPriority", { label }),
          keywords: "priority prioridad",
          run: async () => {
            const previous = priority;
            const next = option?.value ?? null;
            setPriority(next);
            updateTask(currentListId, currentTask.id, { priority: next });
            const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ priority: next }),
            });
            if (res.ok) {
              toast.success(next ? tPriority("set", { label: tPriority(next) }) : tPriority("removed"));
            } else {
              setPriority(previous);
              updateTask(currentListId, currentTask.id, { priority: previous });
              toast.error(t("priorityError"));
            }
          },
        });
      }
    }
    commands.push({
      id: "copy-branch",
      label: t("commandCopyBranch"),
      keywords: "branch git rama",
      run: async () => {
        const res = await apiFetch(`/api/tasks/${currentTask.id}/development`);
        const body: { command?: string | null } | null = res.ok ? await res.json() : null;
        if (body?.command && (await copyToClipboard(body.command))) toast.success(t("developmentCopied"));
        else toast.error(t("developmentCopyError"));
      },
    });
    commands.push({
      id: "copy-link",
      label: t("commandCopyLink"),
      keywords: "link url enlace",
      run: async () => {
        const url = `${window.location.origin}/board/${boardId}?taskId=${currentTask.id}`;
        if (await copyToClipboard(url)) toast.success(t("commandLinkCopied"));
        else toast.error(t("developmentCopyError"));
      },
    });
    commands.push({
      id: "ask-kiki",
      label: t("commandAskKiki"),
      keywords: "kiki ai ia ask preguntar",
      run: () => askKiki(),
    });
    return commands;
  };
  const buildCommandsRef = useRef(buildCommands);
  useEffect(() => {
    buildCommandsRef.current = buildCommands;
  });
  useEffect(() => {
    if (!open) return;
    const commands = () => buildCommandsRef.current();
    useTicketCommands.getState().provide({ title: savedTitle, commands });
    return () => useTicketCommands.getState().release(commands);
    // Re-provided when the ticket changes (its title is what the palette shows); the commands themselves are live.
  }, [open, currentTask.id, savedTitle]);


  const toggleCompleted = async () => {
    if (!canEdit) return;
    const next = !completed;
    const targetList = targetListForCompletion(lists, currentListId, next);

    if (targetList) {
      const effectiveAssigneeId =
        assignee === undefined ? (currentTask.assigneeId ?? null) : (assignee?.id ?? null);
      if (requiresAssigneeForList(targetList.title, effectiveAssigneeId)) {
        toast.error(t("assigneeRequiredForInProgress"));
        return;
      }

      const prevListId = currentListId;
      const prevListTitle = currentListTitle;
      const prevCompleted = completed;
      const prevList = lists.find((l) => l.id === prevListId);
      const prevIndex = prevList?.tasks.findIndex((item) => item.id === currentTask.id) ?? 0;

      moveTask(
        currentTask.id,
        prevListId,
        targetList.id,
        targetList.tasks.length,
      );
      setCurrentListId(targetList.id);
      setCurrentListTitle(targetList.title);
      setCompleted(next);
      updateTask(targetList.id, currentTask.id, { completed: next });

      const revert = () => {
        moveTask(currentTask.id, targetList.id, prevListId, Math.max(0, prevIndex));
        setCurrentListId(prevListId);
        setCurrentListTitle(prevListTitle);
        setCompleted(prevCompleted);
        updateTask(prevListId, currentTask.id, { completed: prevCompleted });
      };

      try {
        const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listId: targetList.id, completed: next }),
        });
        if (res.ok) {
          toast.success(
            next
              ? t("completedAndMoved", { title: targetList.title })
              : t("reopenedAndMoved", { title: targetList.title }),
          );
        } else {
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
      const prevCompleted = completed;
      setCompleted(next);
      updateTask(currentListId, currentTask.id, { completed: next });
      try {
        const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed: next }),
        });
        if (res.ok) {
          toast.success(next ? t("completed") : t("reopened"));
        } else {
          const errBody = await readApiError(res);
          setCompleted(prevCompleted);
          updateTask(currentListId, currentTask.id, { completed: prevCompleted });
          toast.error(
            resolveTaskErrorMessage(errBody, {
              assigneeRequired: t("assigneeRequiredForInProgress"),
              fallback: t("moveError"),
            }),
          );
        }
      } catch {
        setCompleted(prevCompleted);
        updateTask(currentListId, currentTask.id, { completed: prevCompleted });
        toast.error(t("moveError"));
      }
    }
  };

  const saveTitle = async () => {
    if (!canEdit) return;
    const trimmed = title.trim();
    if (!trimmed || trimmed === savedTitle) {
      setTitle(savedTitle);
      return;
    }
    setLoading(true);
    const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: trimmed }),
    });
    if (res.ok) {
      updateTask(currentListId, currentTask.id, { title: trimmed });
      setSavedTitle(trimmed);
      toast.success(t("titleUpdated"));
    } else {
      setTitle(savedTitle);
      toast.error(t("titleUpdateError"));
    }
    setLoading(false);
  };

  /** Ticks or unticks the nth checkbox of the description from the read view. It saves like any edit, without leaving the page. */
  const toggleChecklistItem = async (index: number) => {
    if (!canEdit) return;
    const next = toggleTaskItem(savedDescription, index);
    if (next === null) return;
    const previous = savedDescription;
    setSavedDescription(next);
    const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: next }),
    });
    if (res.ok) {
      updateTask(currentListId, currentTask.id, { description: next });
    } else {
      setSavedDescription(previous);
      toast.error(t("descriptionSaveError"));
    }
  };

  const saveDescription = async (html: string) => {
    if (!canEdit) return;
    if (html === savedDescription) {
      setEditingDescription(false);
      return;
    }
    setLoading(true);
    const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: html }),
    });
    if (res.ok) {
      updateTask(currentListId, currentTask.id, { description: html || null });
      setSavedDescription(html);
      toast.success(t("descriptionSaved"));
    } else {
      toast.error(t("descriptionSaveError"));
    }
    setEditingDescription(false);
    setLoading(false);
  };

  const saveEpic = async (epicId: string | null) => {
    if (!canEdit) return;
    setCurrentEpicId(epicId);
    await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ epicId }),
    });
    updateTask(currentListId, currentTask.id, { epicId });
  };

  const quarterCalendar = useMemo(() => toQuarterRanges(boardQuarters), [boardQuarters]);

  const quarterSelectOptions = useMemo(() => {
    const byKey = new Map<string, BoardQuarterDto>(
      boardQuarters.map((quarter) => [quarter.key, quarter]),
    );
    if (currentQuarter && !byKey.has(currentQuarter)) {
      byKey.set(currentQuarter, {
        key: currentQuarter,
        startDate: "",
        endDate: "",
      });
    }
    return [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [boardQuarters, currentQuarter]);

  const quarterItems: Record<string, string> = {
    none: t("noQuarter"),
    ...Object.fromEntries(
      quarterSelectOptions.map((quarter) => [
        quarter.key,
        quarter.startDate ? formatQuarterOptionLabel(quarter, locale) : quarter.key,
      ]),
    ),
  };

  const assertQuarterDates = (
    quarterKey: string | null | undefined,
    dates: { startDate?: Date | null; dueDate?: Date | null },
  ) => {
    const result = assignmentMismatch(quarterKey, dates, quarterCalendar);
    if (result === "unknown") {
      toast.error(tQuarters("unknownQuarter"));
      return false;
    }
    if (result === "mismatch") {
      toast.error(tQuarters("dateMismatch"));
      return false;
    }
    return true;
  };

  const saveQuarter = async (quarterVal: string) => {
    if (!canEdit) return;
    const next = quarterVal === "none" ? "" : quarterVal.trim();
    if (
      !assertQuarterDates(next || null, {
        startDate: currentStartDate,
        dueDate: currentDueDate,
      })
    ) {
      return;
    }
    const previous = currentQuarter;
    setCurrentQuarter(next);
    const res = await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quarter: next || null }),
    });
    if (!res.ok) {
      setCurrentQuarter(previous);
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      toast.error(body?.message || tQuarters("unknownQuarter"));
      return;
    }
    updateTask(currentListId, currentTask.id, { quarter: next || null });
  };

  const handleAiApply = async (
    newTitle: string,
    newDescription: string,
    acceptedSubtasks: string[],
  ) => {
    if (!canEdit) return;
    // 1. Update title & description
    if (newTitle && newTitle !== savedTitle) {
      setTitle(newTitle);
      setSavedTitle(newTitle);
    }
    if (newDescription && newDescription !== savedDescription) {
      setSavedDescription(newDescription);
    }

    await apiFetch(`/api/tasks/updateTask/${currentTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle || savedTitle,
        description: newDescription || savedDescription,
      }),
    });
    updateTask(currentListId, currentTask.id, {
      title: newTitle || savedTitle,
      description: newDescription || savedDescription,
    });

    // 2. Add accepted subtasks
    for (const subTitle of acceptedSubtasks) {
      try {
        const res = await apiFetch(`/api/tasks/${currentTask.id}/subtasks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: subTitle }),
        });
        if (res.ok) {
          const newSub = await res.json();
          addSubtask(currentListId, currentTask.id, newSub);
        }
      } catch {
        // ignore
      }
    }
  };

  const selectedEpicMeta = epics.find((e) => e.id === currentEpicId);
  const epicItems: Record<string, React.ReactNode> = {
    none: t("noEpic"),
    ...Object.fromEntries(
      epics.map((ep) => [
        ep.id,
        <span key={ep.id} className="flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: ep.color }} />
          <span className="truncate">{ep.title}</span>
        </span>,
      ]),
    ),
  };

  const properties = (
    <>
              {/* Metadata grouped by subject: Placement, Details, People */}
              <div className={cn("flex flex-col gap-3", focusMode && "hidden")}>
              <div className="flex flex-col gap-5">
                <section
                  aria-labelledby="task-meta-placement"
                  className="flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <FieldGroupToggle id="task-meta-placement" label={t("fieldGroupPlacement")} open={fieldGroups.isOpen("placement")} onToggle={() => fieldGroups.toggle("placement")} />
                    <FieldGroupInfoHint text={t("fieldGroupPlacementHint")} />
                  </div>
<div className={cn("flex flex-col gap-0.5", !fieldGroups.isOpen("placement") && "hidden")}>
                  <div className="flex flex-col gap-0.5">
                    {/* Selector de Estado / Lista */}
                    <PropertyRow k="state" icon={CircleDot} label={t("status")} hint={canEdit ? `${t("status")} (${TICKET_SHORTCUT_KEYS.state.toUpperCase()})` : undefined}>
                    <Select
                      value={currentListId}
                      disabled={!canEdit}
                      onValueChange={(targetListId) => {
                        if (targetListId) handleMoveToList(targetListId);
                      }}
                    >
                      <SelectTrigger className={PROPERTY_VALUE}>
                        <span
                          className={cn(
                            "w-2 h-2 rounded-full shrink-0",
                            getStatusTheme(currentListTitle || "").dot,
                          )}
                        />
                        <span className="truncate">{currentListTitle}</span>
                      </SelectTrigger>
                      <SelectContent>
                        {lists.map((l) => {
                          const theme = getStatusTheme(l.title);
                          return (
                            <SelectItem
                              key={l.id}
                              value={l.id}
                              className="text-xs cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn("w-2 h-2 rounded-full", theme.dot)}
                                />
                                <span>{l.title}</span>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    <div className="px-2 empty:hidden"><TaskStateAge taskId={currentTask.id} listId={currentListId} /></div>
                    </PropertyRow>

                    {/* Epic Selector */}
                    {epics.length > 0 && (Boolean(currentEpicId) || isShown("epic")) && (
                      <PropertyRow k="epic" icon={Layers} label={tBoard("epicFilter")} onRemove={canEdit ? () => void removeProperty("epic") : undefined} removeLabel={t("removeProperty", { name: tBoard("epicFilter") })}>
                      <Select
                        // sin `items`, base-ui muestra el id de la épica en el botón en lugar de su nombre
                        items={epicItems}
                        disabled={!canEdit}
                        value={currentEpicId || "none"}
                        onValueChange={(v) => saveEpic(v === "none" ? null : v)}
                      >
                        <SelectTrigger className={PROPERTY_VALUE}>
                          <SelectValue placeholder={tBoard("epicFilter")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t("noEpic")}</SelectItem>
                          {epics.map((ep) => (
                            <SelectItem key={ep.id} value={ep.id}>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: ep.color }}
                                />
                                <span>{ep.title}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      </PropertyRow>
                    )}

                    {canEdit ? (currentQuarter || isShown("quarter")) ? (
                      <PropertyRow k="quarter" icon={CalendarRange} label={t("quarterLabel")} onRemove={canEdit ? () => void removeProperty("quarter") : undefined} removeLabel={t("removeProperty", { name: t("quarterLabel") })}>
                      <Select
                        // sin `items`, base-ui muestra el valor crudo ("none") en lugar de su texto
                        items={quarterItems}
                        value={currentQuarter || "none"}
                        onValueChange={(value) => void saveQuarter(value ?? "none")}
                      >
                        <SelectTrigger
                          className={PROPERTY_VALUE}
                          aria-label={t("quarterLabel")}
                        >
                          <SelectValue placeholder={t("quarterLabel")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t("noQuarter")}</SelectItem>
                          {quarterSelectOptions.map((quarter) => (
                            <SelectItem key={quarter.key} value={quarter.key}>
                              {quarter.startDate
                                ? formatQuarterOptionLabel(quarter, locale)
                                : quarter.key}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      </PropertyRow>
                    ) : null : currentQuarter ? (
                      <Badge variant="secondary" className="h-8 gap-1 text-xs font-bold">
                        <Calendar size={13} />
                        {currentQuarter}
                      </Badge>
                    ) : null}
                    {(!currentStartDate && !currentDueDate && currentDeadlineKind !== "eoq" && isShown("dates")) && (
                      <PropertyRow k="dates" icon={Calendar} label={t("dates")} hint={`${t("dates")} (${TICKET_SHORTCUT_KEYS.dueDate.toUpperCase()})`}>
                      <TaskDatePicker
                        key={`${currentTask.id}-dates-empty`}
                        taskId={currentTask.id}
                        listId={currentListId}
                        startDate={currentStartDate}
                        dueDate={currentDueDate}
                        quarter={currentQuarter || null}
                        deadlineKind={currentDeadlineKind}
                        boardQuarters={boardQuarters}
                        requireDeadline
                        beforeSave={(s, d, meta) =>
                          assertQuarterDates((meta?.quarter ?? currentQuarter) || null, {
                            startDate: s,
                            dueDate: d,
                          })
                        }
                        onSaved={(s, d, meta) => {
                          setCurrentStartDate(s);
                          setCurrentDueDate(d);
                          if (meta?.deadlineKind) setCurrentDeadlineKind(meta.deadlineKind);
                          if (meta?.quarter !== undefined) setCurrentQuarter(meta.quarter ?? "");
                        }}
                      />
                      </PropertyRow>
                    )}
                  </div>
                  {(currentStartDate || currentDueDate || currentDeadlineKind === "eoq") && (
                    <PropertyRow k="dates" icon={Calendar} label={t("dates")} hint={canEdit ? `${t("dates")} (${TICKET_SHORTCUT_KEYS.dueDate.toUpperCase()})` : undefined}>
                    <TaskDatePicker
                      key={`${currentTask.id}-dates`}
                      taskId={currentTask.id}
                      listId={currentListId}
                      startDate={currentStartDate}
                      dueDate={currentDueDate}
                      quarter={currentQuarter || null}
                      deadlineKind={currentDeadlineKind}
                      boardQuarters={boardQuarters}
                      hideTrigger
                      requireDeadline
                      beforeSave={(s, d, meta) =>
                        assertQuarterDates((meta?.quarter ?? currentQuarter) || null, {
                          startDate: s,
                          dueDate: d,
                        })
                      }
                      onSaved={(s, d, meta) => {
                        setCurrentStartDate(s);
                        setCurrentDueDate(d);
                        if (meta?.deadlineKind) setCurrentDeadlineKind(meta.deadlineKind);
                        if (meta?.quarter !== undefined) setCurrentQuarter(meta.quarter ?? "");
                      }}
                    />
                    </PropertyRow>
                  )}
</div>
                </section>


                <section
                  aria-labelledby="task-meta-details"
                  className="flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <FieldGroupToggle id="task-meta-details" label={t("fieldGroupDetails")} open={fieldGroups.isOpen("details")} onToggle={() => fieldGroups.toggle("details")} />
                    <FieldGroupInfoHint text={t("fieldGroupDetailsHint")} />
                  </div>
<div className={cn("flex flex-col gap-0.5", !fieldGroups.isOpen("details") && "hidden")}>
                  <div className="flex flex-col gap-0.5">
                    {(activeLabels.length > 0 || isShown("labels")) && (
                    <PropertyRow k="labels" icon={Tag} label={tLabels("title")} hint={canEdit ? `${tLabels("title")} (${TICKET_SHORTCUT_KEYS.label.toUpperCase()})` : undefined} onRemove={canEdit ? () => void removeProperty("labels") : undefined} removeLabel={t("removeProperty", { name: tLabels("title") })}>
                    <TaskLabels
                      taskId={currentTask.id}
                      boardId={boardId}
                      activeLabels={activeLabels}
                      onLabelsChange={(labels) => {
                        setActiveLabels(labels);
                        updateTask(currentListId, currentTask.id, { labels });
                      }}
                    />
                    </PropertyRow>
                    )}
                    <PropertyRow k="priority" icon={Flag} label={t("priority")} hint={canEdit ? `${t("priority")} (${TICKET_SHORTCUT_KEYS.priority.toUpperCase()})` : undefined}>
                    <TaskPriority
                      taskId={currentTask.id}
                      priority={priority}
                      onSaved={(p) => {
                        setPriority(p);
                        updateTask(currentListId, currentTask.id, { priority: p });
                      }}
                    />
                    </PropertyRow>
                  </div>
                  {(canEdit || calendarColor) && (
                    <PropertyRow k="calendarColor" icon={Palette} label={t("calendarColorLabel")}>
                    <div className="flex min-h-8 items-center px-2 [&_button]:size-4 [&_button]:min-h-0! pointer-coarse:[&_button]:size-8 [&>*]:gap-1.5">
                      {canEdit ? (
                        <CalendarColorSwatches
                          compact
                          value={calendarColor}
                          onChange={(nextColor) => void saveCalendarColor(nextColor)}
                          label={t("calendarColorLabel")}
                          defaultLabel={t("calendarColorDefault")}
                        />
                      ) : (
                        calendarColor && (
                          <span
                            className="size-5 rounded-full border border-border/60 inline-block"
                            style={{ backgroundColor: calendarColor }}
                            aria-label={calendarColor}
                          />
                        )
                      )}
                    </div>
                    </PropertyRow>
                  )}
                  <TaskAttachments
                    taskId={currentTask.id}
                    revealed={isShown("attach")}
                    onCountChange={handleAttachmentCount}
                    onDismiss={() => removeProperty("attach")}
                  />
</div>
                </section>

                {(canManage ||
                  memberCanAssign ||
                  Boolean(assignee) ||
                  Boolean(qa) ||
                  Boolean(codeReviewer) ||
                  Boolean(reporter) ||
                  collaborators.length > 0) && (
                  <section
                    aria-labelledby="task-meta-people"
                    className="flex flex-col gap-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <FieldGroupToggle id="task-meta-people" label={t("fieldGroupPeople")} open={fieldGroups.isOpen("people")} onToggle={() => fieldGroups.toggle("people")} />
                      <FieldGroupInfoHint text={t("fieldGroupPeopleHint")} />
                    </div>
<div className={cn("flex flex-col gap-0.5", !fieldGroups.isOpen("people") && "hidden")}>
                    <div className="flex flex-col gap-0.5">
                      {(reporter || isShown("reporter")) && (
                      <PropertyRow k="reporter" icon={UserPen} label={t("reporterLabel")} onRemove={canEdit && canAssignPeople ? () => void removeProperty("reporter") : undefined} removeLabel={t("removeProperty", { name: t("reporterLabel") })}>
                      <TaskReporter
                        taskId={currentTask.id}
                        boardUsers={boardUsers}
                        reporter={reporter}
                        canManage={canManage}
                        memberCanAssign={memberCanAssign}
                        onReporterChange={(nextReporter) => {
                          setReporter(nextReporter);
                          updateTask(currentListId, currentTask.id, {
                            reporter: nextReporter,
                            reporterId: nextReporter ? nextReporter.id : null,
                          });
                        }}
                      />
                      </PropertyRow>
                      )}
                      <PropertyRow k="assignee" icon={User} label={t("assignee")} hint={canEdit ? `${t("assignee")} (${TICKET_SHORTCUT_KEYS.assign.toUpperCase()})` : undefined}>
                      <TaskAssignee
                        taskId={currentTask.id}
                        boardId={boardId}
                        listTitle={currentListTitle}
                        boardUsers={boardUsers}
                        assignee={assignee}
                        canManage={canManage}
                        memberCanAssign={memberCanAssign}
                        onAssigneeChange={(nextAssignee) => {
                          setAssignee(nextAssignee);
                          setCurrentTask((prev) => ({
                            ...prev,
                            assignee: nextAssignee,
                            assigneeId: nextAssignee ? nextAssignee.id : null,
                          }));
                          updateTask(currentListId, currentTask.id, {
                            assignee: nextAssignee,
                            assigneeId: nextAssignee ? nextAssignee.id : null,
                          });
                        }}
                      />
                      </PropertyRow>
                      {(collaborators.length > 0 || isShown("collaborators")) && (
                      <PropertyRow k="collaborators" icon={Users} label={t("collaborators")} onRemove={canEdit && canAssignPeople ? () => void removeProperty("collaborators") : undefined} removeLabel={t("removeProperty", { name: t("collaborators") })}>
                      <TaskCollaborators
                        taskId={currentTask.id}
                        boardUsers={boardUsers}
                        collaborators={collaborators}
                        canManage={canManage}
                        memberCanAssign={memberCanAssign}
                        onCollaboratorsChange={(nextCollabs) => {
                          setCollaborators(nextCollabs);
                          updateTask(currentListId, currentTask.id, {
                            collaborators: nextCollabs,
                          });
                        }}
                      />
                      </PropertyRow>
                      )}
                      {(qa || isShown("qa")) && (
                      <PropertyRow k="qa" icon={ShieldCheck} label={t("qaLabel")} onRemove={canEdit && canAssignPeople ? () => void removeProperty("qa") : undefined} removeLabel={t("removeProperty", { name: t("qaLabel") })}>
                      <TaskQa
                        taskId={currentTask.id}
                        boardUsers={boardUsers}
                        qa={qa}
                        canManage={canManage}
                        memberCanAssign={memberCanAssign}
                        onQaChange={(nextQa) => {
                          setQa(nextQa);
                          updateTask(currentListId, currentTask.id, {
                            qa: nextQa,
                            qaId: nextQa ? nextQa.id : null,
                          });
                        }}
                      />
                      </PropertyRow>
                      )}
                      {(codeReviewer || isShown("codeReviewer")) && (
                      <PropertyRow k="codeReviewer" icon={GitPullRequest} label={t("codeReviewerLabel")} onRemove={canEdit && canAssignPeople ? () => void removeProperty("codeReviewer") : undefined} removeLabel={t("removeProperty", { name: t("codeReviewerLabel") })}>
                      <TaskCodeReviewer
                        taskId={currentTask.id}
                        boardUsers={boardUsers}
                        codeReviewer={codeReviewer}
                        canManage={canManage}
                        memberCanAssign={memberCanAssign}
                        onCodeReviewerChange={(nextCodeReviewer) => {
                          setCodeReviewer(nextCodeReviewer);
                          updateTask(currentListId, currentTask.id, {
                            codeReviewer: nextCodeReviewer,
                            codeReviewerId: nextCodeReviewer ? nextCodeReviewer.id : null,
                          });
                        }}
                      />
                      </PropertyRow>
                      )}
                    </div>
</div>
                  </section>
                )}
              </div>
              {/* Custom Values / Custom Fields */}
              <TaskCustomFields
                taskId={currentTask.id}
                boardId={boardId}
                // Los campos padre/hijo se guardan por API: se refresca el tablero para que el recorrido y las tarjetas se actualicen ya.
                onTicketLinkChange={() => router.refresh()}
                revealedFieldIds={addedKeys.filter((key) => key.startsWith("cf:")).map((key) => key.slice(3))}
                onEmptyFieldsChange={handleEmptyCustom}
                onDismiss={(fieldId) =>
                  setAdded((prev) => ({
                    id: currentTask.id,
                    keys: (prev.id === currentTask.id ? prev.keys : []).filter((k) => k !== `cf:${fieldId}`),
                  }))
                }
              />
              <AddPropertyMenu items={addItems} onSelect={addProperty} />
              </div>

              <TaskTimeline
                  taskId={currentTask.id}
                  createdAt={currentTask.createdAt}
                  startDate={currentStartDate}
                  dueDate={currentDueDate}
                  quarter={currentQuarter || null}
                  deadlineKind={currentDeadlineKind}
                  quarterCalendar={quarterCalendar}
                />
    </>
  );

  return (
    <>
      <TaskShareModal
        boardId={boardId}
        taskId={currentTask.id}
        taskTitle={savedTitle}
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
      />

      <Dialog
        open={open}
        // Keep the ticket open when Placement (Select) or other portaled menus
        // fire outsidePress/focusOut against the dialog popup.
        disablePointerDismissal
        onOpenChange={(nextOpen, details) => {
          if (nextOpen) return;
          if (
            details.reason === "outside-press" ||
            details.reason === "focus-out"
          ) {
            return;
          }
          onClose();
        }}
      >
        <DialogContent
          showCloseButton={false}
          data-ticket-modal=""
          className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 ring-0 sm:max-w-none"
        >
          <DialogHeader className="flex flex-row items-center gap-2 px-4 py-3 border-b">
            <DialogTitle className="text-sm font-medium text-muted-foreground flex-1 truncate flex items-center gap-2">
              {boardKey && currentTask.number > 0 && <span className="font-mono text-xs text-foreground max-sm:hidden">{formatTicketKey(boardKey, currentTask.number)}</span>}
              <DropdownMenu>
                <DropdownMenuTrigger className="sm:hidden flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 pointer-coarse:min-h-11 pointer-coarse:py-2.5 rounded-md bg-background hover:bg-muted border transition-all cursor-pointer select-none">
                  <span>{currentListTitle}</span>
                  <ChevronDown size={11} className="opacity-60" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44">
                  <DropdownMenuLabel className="text-xs text-muted-foreground uppercase tracking-wider">
                    {t("statusColumn")}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {lists.map((l) => (
                    <DropdownMenuItem
                      key={l.id}
                      onClick={() => handleMoveToList(l.id)}
                      className="flex items-center justify-between text-xs cursor-pointer py-1.5"
                    >
                      <span>{l.title}</span>
                      {l.id === currentListId && (
                        <Check size={13} className="text-primary" />
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {selectedEpicMeta && (
                <Badge
                  className="text-xs font-semibold text-white gap-1"
                  style={{ backgroundColor: selectedEpicMeta.color }}
                >
                  <Layers size={10} />
                  <span>{selectedEpicMeta.title}</span>
                </Badge>
              )}
            </DialogTitle>

            {/* Actions: Share + Task navigation */}
            <div className="flex items-center gap-2 shrink-0">
              <TaskFollow taskId={currentTask.id} />
              <TaskDevelopment taskId={currentTask.id} />
              {/* Collapse or expand the comments panel (wide screens; on phones comments are a tab) */}
              <Tooltip>
                <TooltipTrigger
                  delay={200}
                  render={
                    <button
                      type="button"
                      onClick={focusComments}
                      aria-label={`${t("commentsShow")} (${commentCount})`}
                      className="relative hidden h-7 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
                    />
                  }
                >
                  <MessageSquare size={13} />
                  {commentCount > 0 && <span className="tabular-nums">{commentCount}</span>}
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {t("commentsShow")}
                  {shortcutsOn && <kbd data-slot="kbd" className="rounded bg-background/20 px-1 font-mono text-xs">{TICKET_SHORTCUT_KEYS.comments.toUpperCase()}</kbd>}
                </TooltipContent>
              </Tooltip>

              {/* Focus mode and the shortcut list: the same things Z and ? do, for people who do not use the keyboard. */}
              <Tooltip>
                <TooltipTrigger
                  delay={200}
                  render={
                    <button
                      type="button"
                      onClick={() => setFocusMode((on) => !on)}
                      aria-pressed={focusMode}
                      aria-label={t("shortcutFocus")}
                      aria-keyshortcuts={shortcutsOn ? TICKET_SHORTCUT_KEYS.focus.toUpperCase() : undefined}
                      className="hidden h-7 items-center rounded-md border px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground sm:inline-flex"
                    />
                  }
                >
                  {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {t("shortcutFocus")}
                  {shortcutsOn && <kbd data-slot="kbd" className="rounded bg-background/20 px-1 font-mono text-xs">{TICKET_SHORTCUT_KEYS.focus.toUpperCase()}</kbd>}
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  delay={200}
                  render={
                    <button
                      type="button"
                      onClick={() => setHelpOpen(true)}
                      aria-label={t("shortcutsTitle")}
                      aria-keyshortcuts={shortcutsOn ? "?" : undefined}
                      className="hidden h-7 items-center rounded-md border px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
                    />
                  }
                >
                  <Keyboard size={13} />
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {t("shortcutsTitle")}
                  {shortcutsOn && <kbd data-slot="kbd" className="rounded bg-background/20 px-1 font-mono text-xs">?</kbd>}
                </TooltipContent>
              </Tooltip>

              {canEdit && <Button
                variant="outline"
                size="sm"
                onClick={() => setShareModalOpen(true)}
                className="h-7 pointer-coarse:h-10 pointer-coarse:px-3 max-sm:pointer-coarse:hidden text-xs gap-1 px-2 text-muted-foreground hover:text-foreground"
                title={t("shareTitle")}
              >
                <Share2 size={13} />
                <span className="hidden sm:inline">{t("share")}</span>
              </Button>}

              <div className="flex items-center gap-1 border-l pl-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11"
                  disabled={!hasPrev}
                  onClick={() => goTo(currentIndex - 1)}
                  title={t("previous")}
                >
                  <ChevronLeft size={15} />
                </Button>
                <span className="text-xs text-muted-foreground tabular-nums min-w-12 text-center max-sm:pointer-coarse:hidden">
                  {currentIndex + 1} / {allTasks.length}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11"
                  disabled={!hasNext}
                  onClick={() => goTo(currentIndex + 1)}
                  title={t("next")}
                >
                  <ChevronRight size={15} />
                </Button>
              </div>

              <DialogClose
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11"
                    aria-label={tCommon("close")}
                    title={tCommon("close")}
                  />
                }
              >
                <X size={16} />
              </DialogClose>
            </div>
          </DialogHeader>

          {/* Mobile tab switcher */}
          <div className="flex sm:hidden border-b">
            <button
              className={`flex-1 py-2 pointer-coarse:py-3 text-sm font-medium transition-colors ${
                mobileTab === "details"
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground"
              }`}
              onClick={() => setMobileTab("details")}
            >
              {t("details")}
            </button>
            <button
              className={`flex-1 py-2 pointer-coarse:py-3 text-sm font-medium transition-colors ${
                mobileTab === "comments"
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground"
              }`}
              onClick={() => setMobileTab("comments")}
            >
              {t("comments")}
            </button>
          </div>

          <div
            key={currentTask.id}
            className="flex min-h-0 flex-1 overflow-hidden"
          >
            {/* Main column: the ticket and everything that happens to it */}
            <div
              className={`min-w-0 flex-1 overflow-y-auto [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] max-sm:pointer-coarse:[&_button:not([data-info-bubble])]:min-h-11`}
            >
              <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col gap-4 px-4 pt-5 sm:px-8">
                <div className={cn("flex flex-col gap-4", mobileTab !== "details" && "max-sm:hidden")}>
              <div className="flex items-start gap-2">
                <button
                  onClick={toggleCompleted}
                  disabled={!canEdit}
                  className="mt-4 shrink-0 pointer-coarse:flex pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center text-muted-foreground hover:text-primary transition-colors disabled:hover:text-muted-foreground disabled:cursor-default"
                >
                  {completed ? (
                    <CheckCircle2 size={20} className="text-primary" />
                  ) : (
                    <Circle size={20} />
                  )}
                </button>

                {editingTitle ? (
                  <textarea
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onBlur={() => {
                      saveTitle();
                      setEditingTitle(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        saveTitle();
                        setEditingTitle(false);
                      }
                      if (e.key === "Escape") {
                        setTitle(savedTitle);
                        setEditingTitle(false);
                      }
                    }}
                    disabled={loading}
                    autoFocus
                    rows={1}
                    className="w-full text-2xl font-bold px-2 py-2 rounded-md border-0 outline-none focus:ring-1 focus:ring-ring resize-none bg-muted/50"
                  />
                ) : (
                  <h2
                    onClick={() => {
                      if (canEdit) setEditingTitle(true);
                    }}
                    className={`flex-1 text-2xl font-bold tracking-tight px-2 py-2 rounded-md transition-colors ${
                      canEdit ? "cursor-pointer hover:bg-muted/50" : ""
                    } ${
                      completed ? "line-through text-muted-foreground" : ""
                    }`}
                  >
                    {savedTitle}
                  </h2>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {canEdit && <KikiTicketMenu onChoose={chooseKikiAction} />}
                {canEdit && (
                  <TaskAiImprove
                    showTrigger={false}
                    taskId={currentTask.id}
                    currentTitle={savedTitle}
                    currentDescription={savedDescription}
                    descriptionLanguage={descriptionLanguage}
                    onDescriptionLanguageChange={setDescriptionLanguage}
                    showLanguageSelect={false}
                    onApply={handleAiApply}
                  />
                )}
                {canEdit && (
                  <span className="relative inline-flex h-8 shrink-0 items-center rounded-md border bg-background pl-2.5 pr-2 shadow-2xs pointer-coarse:h-11">
                    <Globe size={13} className="shrink-0 text-muted-foreground" aria-hidden />
                    <ChoiceSelect
                      aria-label={t("descriptionLanguage")}
                      title={t("descriptionLanguage")}
                      value={descriptionLanguage}
                      onChange={(event) => {
                        const language = event.target.value;
                        if (
                          language === "en" ||
                          language === "es" ||
                          language === "tl"
                        ) {
                          setDescriptionLanguage(language);
                        }
                      }}
                      className="h-8 cursor-pointer appearance-none border-0 bg-transparent py-0 pl-1.5 pr-0 text-sm font-sans leading-8 font-medium pointer-coarse:h-11 text-foreground focus-visible:outline-none"
                    >
                      <option value="en">English</option>
                      <option value="es">Español</option>
                      <option value="tl">Tagalog</option>
                    </ChoiceSelect>
                  </span>
                )}
              </div>

                {!wide && !focusMode && <div className="flex flex-col gap-3">{properties}</div>}
              <div role="group" aria-label={t("description")} className="-mx-3">

                {editingDescription ? (
                  <TaskDescriptionEditor
                    content={formatTicketDescriptionHtml(savedDescription)}
                    loading={loading}
                    onSave={(html) => saveDescription(html)}
                    onCancel={() => setEditingDescription(false)}
                    tickets={
                      boardKey
                        ? allTasks
                            .filter((entry) => entry.task.id !== currentTask.id && entry.task.number > 0)
                            .map((entry) => ({ key: formatTicketKey(boardKey, entry.task.number), title: entry.task.title }))
                        : []
                    }
                    people={boardUsers.map((user) => ({ id: user.id, name: user.name ?? user.email }))}
                  />
                ) : (
                  <TaskDescriptionView
                    html={savedDescription}
                    taskId={currentTask.id}
                    canEdit={canEdit}
                    onEdit={() => setEditingDescription(true)}
                    onToggleItem={toggleChecklistItem}
                    onOpenTicket={({ id, boardId: linkedBoard }) => {
                      // A ticket of this board opens in place; one of another board needs its own page.
                      const index = allTasks.findIndex((entry) => entry.task.id === id);
                      if (index >= 0) goTo(index);
                      else router.push(`/board/${linkedBoard}?taskId=${id}`);
                    }}
                  />
                )}
              </div>

              <TaskSubtasks taskId={currentTask.id} listId={currentListId} />

              <TaskRelations
                taskId={currentTask.id}
                revealed={isShown("relations")}
                candidates={allTasks
                  .filter((entry) => entry.task.id !== currentTask.id && entry.task.number > 0)
                  .map((entry) => ({
                    id: entry.task.id,
                    key: boardKey ? formatTicketKey(boardKey, entry.task.number) : String(entry.task.number),
                    title: entry.task.title,
                    completed: entry.task.completed,
                  }))}
                onCountChange={handleRelationCount}
                onDismiss={() => void removeProperty("relations")}
                onChanged={refreshBoardRelations}
                onOpenTicket={(id) => {
                  const index = allTasks.findIndex((entry) => entry.task.id === id);
                  if (index >= 0) goTo(index);
                  else router.push(`/board/${boardId}?taskId=${id}`);
                }}
              />
              <TaskHierarchy
                focusId={currentTask.id}
                nodes={hierarchyNodes}
                onNavigate={(id) => {
                  const index = allTasks.findIndex((entry) => entry.task.id === id);
                  if (index >= 0) goTo(index);
                }}
              />

                </div>

                {/* Activity: comments, history and Claude's changelog, in one stream */}
                <section
                  id="ticket-activity"
                  aria-label={t("comments")}
                  className={cn("mt-4 flex flex-1 flex-col", mobileTab !== "comments" && "max-sm:hidden", focusMode && "hidden")}
                >
                  <TaskComments
                    taskId={currentTask.id}
                    boardId={boardId}
                    members={boardUsers}
                    onCountChange={handleCountChange}
                    ownUserId={ownUserId ?? undefined}
                    canManage={canManage}
                  />
                </section>
              </div>
            </div>

            {/* Properties */}
            {wide && !focusMode && (
              <aside
                aria-label={t("properties")}
                className="hidden w-80 shrink-0 overflow-y-auto border-l px-5 py-5 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] sm:flex sm:flex-col sm:gap-5 xl:w-[23rem]"
              >
                <h3 className="text-base font-semibold tracking-tight">{t("properties")}</h3>
                {properties}
              </aside>
            )}
          </div>
          <TicketSheetBar
            canEdit={canEdit}
            completed={completed}
            onComment={sheetComment}
            onAssign={sheetAssign}
            onShare={() => setShareModalOpen(true)}
            onToggleCompleted={toggleCompleted}
          />
          {/* Inside the ticket's dialog so Escape closes the list first and the ticket stays open. */}
          <ShortcutsHelp open={helpOpen} onOpenChange={setHelpOpen} />
        </DialogContent>
      </Dialog>
    </>
  );
}

