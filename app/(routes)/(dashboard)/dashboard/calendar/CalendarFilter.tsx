"use client";

import type { ReactNode } from "react";
import {
  Archive,
  Calendar,
  CalendarClock,
  Flag,
  Layers,
  LayoutGrid,
  ListFilter,
  User,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { filterChipAppearance } from "@/app/(routes)/(dashboard)/board/[boardId]/components/BoardFilters/filterChipAppearance";
import {
  EMPTY_CALENDAR_FILTERS,
  activeFilterCount,
  type CalendarArchiveFilter,
  type CalendarDeadlineFilter,
  type CalendarFilterOptions,
  type CalendarFilters,
  type CalendarFlavorFilter,
  type CalendarItemTypeFilter,
  type CalendarPriorityFilter,
  type CalendarStatusFilter,
} from "@/lib/calendar/filters";

function getInitials(label: string) {
  const words = label.trim().split(/\s+/);
  if (words.length > 1) {
    return words
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase();
  }
  return label[0]?.toUpperCase() ?? "?";
}

export function CalendarFilter({
  filters,
  onChange,
  options,
}: {
  filters: CalendarFilters;
  onChange: (filters: CalendarFilters) => void;
  options: CalendarFilterOptions;
}) {
  const t = useTranslations("calendar");
  const tAvail = useTranslations("availability");
  const tBoard = useTranslations("board");
  const tCommon = useTranslations("common");
  const tFilters = useTranslations("filters");
  const tPriority = useTranslations("priority");

  const count = activeFilterCount(filters);

  const ITEM_TYPE_OPTIONS: { value: CalendarItemTypeFilter; label: string }[] = [
    { value: "all", label: tFilters("all") },
    { value: "tickets", label: t("filterTypeTickets") },
    { value: "events", label: t("filterTypeEvents") },
    { value: "tasks", label: t("filterTypeTasks") },
  ];

  const FLAVOR_OPTIONS: { value: CalendarFlavorFilter; label: string }[] = [
    { value: "all", label: tFilters("all") },
    { value: "work", label: tAvail("kindWork") },
    { value: "fun", label: tAvail("kindFun") },
  ];

  const STATUS_OPTIONS: { value: CalendarStatusFilter; label: string }[] = [
    { value: "all", label: tFilters("all") },
    { value: "pending", label: tFilters("pending") },
    { value: "completed", label: tFilters("completed") },
  ];

  const ARCHIVE_OPTIONS: { value: CalendarArchiveFilter; label: string }[] = [
    { value: "active", label: tFilters("active") },
    { value: "archived", label: tFilters("archived") },
    { value: "all", label: tFilters("allWithArchive") },
  ];

  const PRIORITY_OPTIONS: { value: CalendarPriorityFilter; label: string }[] = [
    { value: "all", label: tPriority("all") },
    { value: "urgent", label: tPriority("urgent") },
    { value: "high", label: tPriority("high") },
    { value: "medium", label: tPriority("medium") },
    { value: "low", label: tPriority("low") },
    { value: "none", label: tPriority("none") },
  ];

  const DEADLINE_OPTIONS: { value: CalendarDeadlineFilter; label: string }[] = [
    { value: "all", label: t("filterAllDeadlines") },
    { value: "date", label: t("filterDeadlineDate") },
    { value: "eoq", label: t("filterDeadlineEoq") },
  ];

  const scopedEpics =
    filters.boardId === "all"
      ? options.epics
      : options.epics.filter((epic) => epic.boardId === filters.boardId);

  const scopedLabels =
    filters.boardId === "all"
      ? options.labels
      : options.labels.filter((label) => label.boardId === filters.boardId);

  const boardById = new Map(options.boards.map((board) => [board.id, board]));
  const epicTitleCounts = new Map<string, number>();
  for (const epic of options.epics) {
    epicTitleCounts.set(epic.title, (epicTitleCounts.get(epic.title) ?? 0) + 1);
  }
  const labelTitleCounts = new Map<string, number>();
  for (const label of options.labels) {
    const name = label.title || tCommon("unnamed");
    labelTitleCounts.set(name, (labelTitleCounts.get(name) ?? 0) + 1);
  }
  const formatEpicLabel = (epic: { title: string; boardId: string }) => {
    if (filters.boardId !== "all") return epic.title;
    const board = boardById.get(epic.boardId);
    if (!board || (epicTitleCounts.get(epic.title) ?? 0) <= 1) return epic.title;
    return `${epic.title} · ${board.title}`;
  };
  const formatLabelChip = (label: { title: string; boardId: string }) => {
    const name = label.title || tCommon("unnamed");
    if (filters.boardId !== "all") return name;
    const board = boardById.get(label.boardId);
    if (!board || (labelTitleCounts.get(name) ?? 0) <= 1) return name;
    return `${name} · ${board.title}`;
  };
  const labelGroups = (() => {
    const groups = new Map<string, typeof scopedLabels>();
    for (const label of scopedLabels) {
      const group = groups.get(label.boardId) ?? [];
      group.push(label);
      groups.set(label.boardId, group);
    }
    return [...groups.entries()].map(([boardId, labels]) => ({
      boardId,
      board: boardById.get(boardId) ?? null,
      labels,
    }));
  })();

  // Base UI Select renders the raw value when closed unless `items` maps every value to its display node.
  const boardItems: Record<string, ReactNode> = {
    all: t("filterAllBoards"),
    ...Object.fromEntries(
      options.boards.map((board) => [
        board.id,
        <span key={board.id} className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: board.color ?? "#6366f1" }}
          />
          <span className="truncate">{board.title}</span>
        </span>,
      ]),
    ),
  };

  const personItems: Record<string, ReactNode> = {
    all: t("filterAllPeople"),
    unassigned: tBoard("unassigned"),
    ...Object.fromEntries(options.people.map((person) => [person.id, person.label])),
  };

  const priorityItems = Object.fromEntries(
    PRIORITY_OPTIONS.map((opt) => [opt.value, opt.label]),
  );

  const deadlineItems = Object.fromEntries(
    DEADLINE_OPTIONS.map((opt) => [opt.value, opt.label]),
  );

  const quarterItems: Record<string, ReactNode> = {
    all: tBoard("allQuarters"),
    ...Object.fromEntries(options.quarters.map((quarter) => [quarter, quarter])),
  };

  const epicItems: Record<string, ReactNode> = {
    all: tBoard("allEpics"),
    ...Object.fromEntries(
      scopedEpics.map((epic) => [
        epic.id,
        <span key={epic.id} className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: epic.color }}
          />
          <span className="truncate">{formatEpicLabel(epic)}</span>
        </span>,
      ]),
    ),
  };

  const handleBoardChange = (nextBoardId: string) => {
    if (nextBoardId === "all") {
      onChange({ ...filters, boardId: "all" });
      return;
    }
    const validEpicIds = new Set(
      options.epics.filter((epic) => epic.boardId === nextBoardId).map((epic) => epic.id),
    );
    const validLabelIds = new Set(
      options.labels.filter((label) => label.boardId === nextBoardId).map((label) => label.id),
    );
    onChange({
      ...filters,
      boardId: nextBoardId,
      epicId: filters.epicId !== "all" && !validEpicIds.has(filters.epicId) ? "all" : filters.epicId,
      labelIds: filters.labelIds.filter((id) => validLabelIds.has(id)),
    });
  };

  const toggleLabel = (id: string) => {
    const next = filters.labelIds.includes(id)
      ? filters.labelIds.filter((labelId) => labelId !== id)
      : [...filters.labelIds, id];
    onChange({ ...filters, labelIds: next });
  };

  const reset = () => onChange(EMPTY_CALENDAR_FILTERS);

  const selectedBoard = options.boards.find((b) => b.id === filters.boardId);
  const selectedPerson = options.people.find((p) => p.id === filters.personId);
  const selectedEpic = options.epics.find((e) => e.id === filters.epicId);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 cursor-pointer"
              data-testid="calendar-filters-trigger"
            >
              <ListFilter size={13} />
              <span>{t("filter")}</span>
              {count > 0 && (
                <span className="size-4 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-medium">
                  {count}
                </span>
              )}
            </Button>
          }
        />
        <PopoverContent
          align="start"
          className="w-80 max-h-[min(75vh,34rem)] overflow-y-auto p-3 flex flex-col gap-3"
        >
          <p className="text-sm font-semibold">{tFilters("title")}</p>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("filterType")}
            </span>
            <ToggleGroup
              variant="outline"
              size="sm"
              className="w-full grid grid-cols-4"
              value={[filters.itemType]}
              onValueChange={(next) => {
                const value = next[0] as CalendarItemTypeFilter | undefined;
                if (value) onChange({ ...filters, itemType: value });
              }}
            >
              {ITEM_TYPE_OPTIONS.map((option) => (
                <ToggleGroupItem key={option.value} value={option.value} className="w-full text-xs">
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("filterWorkFun")}
            </span>
            <ToggleGroup
              value={[filters.flavor]}
              onValueChange={(val: string[]) => {
                const next = val.find((v) => v !== filters.flavor) ?? filters.flavor;
                onChange({ ...filters, flavor: next as CalendarFlavorFilter });
              }}
              className="border rounded-full bg-background w-full justify-start flex-wrap"
            >
              {FLAVOR_OPTIONS.map((opt) => (
                <ToggleGroupItem
                  key={opt.value}
                  value={opt.value}
                  className="text-xs h-8 px-2.5 gap-1"
                >
                  <span>{opt.label}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("filterStatus")}
            </span>
            <ToggleGroup
              value={[filters.status]}
              onValueChange={(val: string[]) => {
                const next = val.find((v) => v !== filters.status) ?? filters.status;
                onChange({ ...filters, status: next as CalendarStatusFilter });
              }}
              className="border rounded-full bg-background w-full justify-start flex-wrap"
            >
              {STATUS_OPTIONS.map((opt) => (
                <ToggleGroupItem
                  key={opt.value}
                  value={opt.value}
                  className="text-xs h-8 px-2.5 gap-1"
                >
                  <span>{opt.label}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {tFilters("archiveScope")}
            </span>
            <ToggleGroup
              value={[filters.archiveStatus]}
              onValueChange={(val: string[]) => {
                const next =
                  val.find((v) => v !== filters.archiveStatus) ?? filters.archiveStatus;
                onChange({ ...filters, archiveStatus: next as CalendarArchiveFilter });
              }}
              className="border rounded-full bg-background w-full justify-start flex-wrap"
            >
              {ARCHIVE_OPTIONS.map((opt) => (
                <ToggleGroupItem
                  key={opt.value}
                  value={opt.value}
                  className="text-xs h-8 px-2.5 gap-1"
                >
                  {opt.value === "archived" && <Archive size={11} />}
                  <span>{opt.label}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("filterBoard")}
            </span>
            <Select
              items={boardItems}
              value={filters.boardId}
              onValueChange={(val) => handleBoardChange(val ?? "all")}
            >
              <SelectTrigger className="h-8 text-xs w-full gap-1.5 bg-background">
                <LayoutGrid size={12} className="text-muted-foreground" />
                <SelectValue placeholder={t("filterBoard")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  {t("filterAllBoards")}
                </SelectItem>
                {options.boards.map((board) => (
                  <SelectItem key={board.id} value={board.id} className="text-xs">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: board.color ?? "#6366f1" }}
                      />
                      <span className="truncate">{board.title}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("filterPerson")}
            </span>
            <Select
              items={personItems}
              value={filters.personId}
              onValueChange={(val) => onChange({ ...filters, personId: val ?? "all" })}
            >
              <SelectTrigger className="h-8 text-xs w-full gap-1.5 bg-background">
                <User size={12} className="text-muted-foreground" />
                <SelectValue placeholder={t("filterPerson")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  {t("filterAllPeople")}
                </SelectItem>
                <SelectItem value="unassigned" className="text-xs text-muted-foreground">
                  {tBoard("unassigned")}
                </SelectItem>
                {options.people.map((person) => (
                  <SelectItem key={person.id} value={person.id} className="text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-4 h-4 rounded-full bg-primary/20 text-primary text-[9px] font-semibold flex items-center justify-center shrink-0">
                        {getInitials(person.label)}
                      </div>
                      <span className="truncate">{person.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {tPriority("label")}
            </span>
            <Select
              items={priorityItems}
              value={filters.priority}
              onValueChange={(val) =>
                onChange({ ...filters, priority: (val ?? "all") as CalendarPriorityFilter })
              }
            >
              <SelectTrigger className="h-8 text-xs w-full gap-1.5 bg-background">
                <Flag size={12} className="text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("filterDeadline")}
            </span>
            <Select
              items={deadlineItems}
              value={filters.deadlineKind}
              onValueChange={(val) =>
                onChange({ ...filters, deadlineKind: (val ?? "all") as CalendarDeadlineFilter })
              }
            >
              <SelectTrigger className="h-8 text-xs w-full gap-1.5 bg-background">
                <CalendarClock size={12} className="text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DEADLINE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {options.quarters.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {tBoard("quarter")}
              </span>
              <Select
                items={quarterItems}
                value={filters.quarter}
                onValueChange={(val) => onChange({ ...filters, quarter: val ?? "all" })}
              >
                <SelectTrigger className="h-8 text-xs w-full gap-1 bg-background">
                  <Calendar size={12} className="text-muted-foreground" />
                  <SelectValue placeholder={tBoard("quarter")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    {tBoard("allQuarters")}
                  </SelectItem>
                  {options.quarters.map((quarter) => (
                    <SelectItem key={quarter} value={quarter} className="text-xs">
                      {quarter}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {scopedEpics.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {tBoard("epicFilter")}
              </span>
              <Select
                items={epicItems}
                value={filters.epicId}
                onValueChange={(val) => onChange({ ...filters, epicId: val ?? "all" })}
              >
                <SelectTrigger className="h-8 text-xs w-full gap-1 bg-background">
                  <Layers size={12} className="text-muted-foreground" />
                  <SelectValue placeholder={tBoard("epicFilter")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    {tBoard("allEpics")}
                  </SelectItem>
                  {scopedEpics.map((epic) => (
                    <SelectItem key={epic.id} value={epic.id} className="text-xs">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: epic.color }}
                        />
                        <span className="truncate">{formatEpicLabel(epic)}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {scopedLabels.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {tFilters("labels")}
              </span>
              {filters.boardId === "all" && labelGroups.length > 1 ? (
                <div className="flex flex-col gap-2">
                  {labelGroups.map((group) => (
                    <div key={group.boardId} className="flex flex-col gap-1">
                      {group.board && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: group.board.color ?? "#6366f1" }}
                          />
                          <span className="truncate">{group.board.title}</span>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1">
                        {group.labels.map((label) => {
                          const active = filters.labelIds.includes(label.id);
                          return (
                            <Badge
                              key={label.id}
                              render={<button type="button" />}
                              aria-pressed={active}
                              onClick={() => toggleLabel(label.id)}
                              className={`cursor-pointer text-white transition-opacity text-xs ${
                                active
                                  ? "opacity-100 ring-2 ring-offset-1 ring-ring"
                                  : "opacity-45 hover:opacity-70"
                              }`}
                              style={{ backgroundColor: label.color }}
                            >
                              {label.title || tCommon("unnamed")}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {scopedLabels.map((label) => {
                    const active = filters.labelIds.includes(label.id);
                    return (
                      <Badge
                        key={label.id}
                        render={<button type="button" />}
                        aria-pressed={active}
                        onClick={() => toggleLabel(label.id)}
                        className={`cursor-pointer text-white transition-opacity text-xs ${
                          active
                            ? "opacity-100 ring-2 ring-offset-1 ring-ring"
                            : "opacity-45 hover:opacity-70"
                        }`}
                        style={{ backgroundColor: label.color }}
                      >
                        {label.title || tCommon("unnamed")}
                      </Badge>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {count > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={reset}
              className="h-8 text-xs gap-1 text-muted-foreground self-start"
            >
              <X size={12} />
              {tCommon("clear")}
            </Button>
          )}
        </PopoverContent>
      </Popover>

      {filters.itemType !== "all" && (() => {
        const text =
          ITEM_TYPE_OPTIONS.find((opt) => opt.value === filters.itemType)?.label ?? filters.itemType;
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className="h-7 gap-1 text-xs cursor-pointer border-transparent bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={() => onChange({ ...filters, itemType: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}

      {filters.flavor !== "all" && (() => {
        const text = filters.flavor === "work" ? tAvail("kindWork") : tAvail("kindFun");
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className="h-7 gap-1 text-xs cursor-pointer border-transparent bg-indigo-600 text-white hover:bg-indigo-600/90"
            onClick={() => onChange({ ...filters, flavor: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.status !== "all" && (() => {
        const text = filters.status === "pending" ? tFilters("pending") : tFilters("completed");
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className="h-7 gap-1 text-xs cursor-pointer border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90"
            onClick={() => onChange({ ...filters, status: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.archiveStatus !== "active" && (() => {
        const chip = filterChipAppearance("archive");
        const text =
          ARCHIVE_OPTIONS.find((opt) => opt.value === filters.archiveStatus)?.label ??
          filters.archiveStatus;
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className={chip.className}
            style={chip.style}
            onClick={() => onChange({ ...filters, archiveStatus: "active" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.boardId !== "all" && (() => {
        const chip = filterChipAppearance("epic", selectedBoard?.color ?? undefined);
        const text = selectedBoard?.title ?? t("filterBoard");
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className={chip.className}
            style={chip.style}
            onClick={() => onChange({ ...filters, boardId: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.personId !== "all" && (() => {
        const chip = filterChipAppearance("member");
        const text =
          filters.personId === "unassigned"
            ? tBoard("unassigned")
            : (selectedPerson?.label ?? t("filterPerson"));
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className={chip.className}
            style={chip.style}
            onClick={() => onChange({ ...filters, personId: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.priority !== "all" && (() => {
        const text =
          PRIORITY_OPTIONS.find((opt) => opt.value === filters.priority)?.label ?? filters.priority;
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className="h-7 gap-1 text-xs cursor-pointer border-transparent bg-rose-600 text-white hover:bg-rose-600/90"
            onClick={() => onChange({ ...filters, priority: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.deadlineKind !== "all" && (() => {
        const chip = filterChipAppearance("due");
        const text =
          DEADLINE_OPTIONS.find((opt) => opt.value === filters.deadlineKind)?.label ??
          filters.deadlineKind;
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className={chip.className}
            style={chip.style}
            onClick={() => onChange({ ...filters, deadlineKind: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.quarter !== "all" && (() => {
        const chip = filterChipAppearance("quarter");
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${filters.quarter}`}
            className={chip.className}
            style={chip.style}
            onClick={() => onChange({ ...filters, quarter: "all" })}
          >
            {filters.quarter}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.epicId !== "all" && (() => {
        const chip = filterChipAppearance("epic", selectedEpic?.color);
        const text = selectedEpic ? formatEpicLabel(selectedEpic) : tBoard("epicFilter");
        return (
          <Badge
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className={chip.className}
            style={chip.style}
            onClick={() => onChange({ ...filters, epicId: "all" })}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })()}
      {filters.labelIds.map((id) => {
        const label = options.labels.find((l) => l.id === id);
        if (!label) return null;
        const chip = filterChipAppearance("label", label.color);
        const text = formatLabelChip(label);
        return (
          <Badge
            key={id}
            render={<button type="button" />}
            aria-label={`${tCommon("clear")}: ${text}`}
            className={chip.className}
            style={chip.style}
            onClick={() => toggleLabel(id)}
          >
            {text}
            <X size={11} />
          </Badge>
        );
      })}

      {count > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={reset}
          className="h-8 text-xs gap-1 text-muted-foreground"
        >
          <X size={12} />
          {tCommon("clear")}
        </Button>
      )}
    </div>
  );
}
