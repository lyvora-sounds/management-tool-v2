"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  CalendarClock,
  Flag,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dateLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { getStatusTheme } from "@/lib/statusTheme";
import {
  ticketHasExistingDates,
  type CalendarBoardTicketOption,
} from "@/lib/calendar/fetch";
import {
  EMPTY_TICKET_PICKER_FILTERS,
  activeTicketPickerFilterCount,
  collectTicketPickerOptions,
  filterBoardTickets,
  personDisplayLabel,
  type TicketPickerFilters,
  type TicketScheduleFilter,
} from "@/lib/calendar/ticketPicker";

type Props = {
  tickets: CalendarBoardTicketOption[];
  loading: boolean;
  selectedTicketId: string;
  onSelect: (ticketId: string) => void;
  locale: string;
};

const PRIORITY_KEYS = new Set(["urgent", "high", "medium", "low"]);

function priorityPillClass(priority: string): string {
  switch (priority) {
    case "urgent":
      return "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400";
    case "high":
      return "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400";
    case "medium":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    default:
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
  }
}

function formatDateChip(iso: string | null, loc: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(dateLocale(loc), {
    month: "short",
    day: "numeric",
  });
}

function formatScheduleChip(
  ticket: CalendarBoardTicketOption,
  loc: string,
  eoqLabel: string,
): string | null {
  if (!ticketHasExistingDates(ticket)) return null;
  if (ticket.deadlineKind === "eoq" && ticket.quarter) return eoqLabel;
  const startLabel = formatDateChip(ticket.startDate, loc);
  const dueLabel = formatDateChip(ticket.dueDate, loc);
  if (startLabel && dueLabel && startLabel !== dueLabel) {
    return `${startLabel} – ${dueLabel}`;
  }
  return dueLabel || startLabel;
}

export function CalendarTicketPicker({
  tickets,
  loading,
  selectedTicketId,
  onSelect,
  locale,
}: Props) {
  const t = useTranslations("calendar");
  const tCommon = useTranslations("common");
  const tFilters = useTranslations("filters");
  const tPriority = useTranslations("priority");

  const [filters, setFilters] = useState<TicketPickerFilters>(EMPTY_TICKET_PICKER_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const selectedTicket = useMemo(
    () => tickets.find((item) => item.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId],
  );

  const pickerOptions = useMemo(() => collectTicketPickerOptions(tickets), [tickets]);
  const filteredTickets = useMemo(
    () => filterBoardTickets(tickets, filters),
    [tickets, filters],
  );
  const filterCount = activeTicketPickerFilterCount(filters);

  const listItems: Record<string, ReactNode> = useMemo(
    () => ({
      all: tFilters("all"),
      ...Object.fromEntries(pickerOptions.lists.map((l) => [l.id, l.title])),
    }),
    [pickerOptions.lists, tFilters],
  );

  const assigneeItems: Record<string, ReactNode> = useMemo(
    () => ({
      all: tFilters("all"),
      unassigned: t("pickerUnassigned"),
      ...Object.fromEntries(pickerOptions.assignees.map((p) => [p.id, p.label])),
    }),
    [pickerOptions.assignees, tFilters, t],
  );

  const qaItems: Record<string, ReactNode> = useMemo(
    () => ({
      all: tFilters("all"),
      unassigned: t("pickerUnassigned"),
      ...Object.fromEntries(pickerOptions.qas.map((p) => [p.id, p.label])),
    }),
    [pickerOptions.qas, tFilters, t],
  );

  const priorityItems: Record<string, ReactNode> = useMemo(
    () => ({
      all: tPriority("all"),
      urgent: tPriority("urgent"),
      high: tPriority("high"),
      medium: tPriority("medium"),
      low: tPriority("low"),
      none: tPriority("none"),
    }),
    [tPriority],
  );

  const epicItems: Record<string, ReactNode> = useMemo(
    () => ({
      all: tFilters("all"),
      none: t("pickerNoEpic"),
      ...Object.fromEntries(pickerOptions.epics.map((e) => [e.id, e.title])),
    }),
    [pickerOptions.epics, tFilters, t],
  );

  const scheduleItems: Record<string, ReactNode> = useMemo(
    () => ({
      all: tFilters("all"),
      unscheduled: t("pickerScheduleUnscheduled"),
      scheduled: t("pickerScheduleScheduled"),
    }),
    [tFilters, t],
  );

  const toggleLabel = (labelId: string) => {
    setFilters((prev) => ({
      ...prev,
      labelIds: prev.labelIds.includes(labelId)
        ? prev.labelIds.filter((id) => id !== labelId)
        : [...prev.labelIds, labelId],
    }));
  };

  const renderTicketMetadata = (ticket: CalendarBoardTicketOption) => {
    const statusTheme = getStatusTheme(ticket.listTitle, ticket.completed);
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium",
            statusTheme.bg,
            statusTheme.text,
            statusTheme.border,
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", statusTheme.dot)} />
          <span>{ticket.listTitle}</span>
        </span>

        {ticket.priority && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium",
              priorityPillClass(ticket.priority),
            )}
          >
            <Flag size={10} className="shrink-0" />
            <span>
              {PRIORITY_KEYS.has(ticket.priority)
                ? tPriority(ticket.priority as "urgent" | "high" | "medium" | "low")
                : ticket.priority}
            </span>
          </span>
        )}

        {ticket.assignee && (
          <span className="inline-flex items-center gap-1 rounded-md bg-background/80 border px-1.5 py-0.5 text-muted-foreground">
            <User size={11} className="shrink-0" />
            <span className="truncate max-w-32">{personDisplayLabel(ticket.assignee)}</span>
          </span>
        )}

        {ticket.qa && (
          <span className="inline-flex items-center gap-1 rounded-md bg-background/80 border px-1.5 py-0.5 text-muted-foreground">
            <ShieldCheck size={11} className="shrink-0" />
            <span className="truncate max-w-32">
              {t("pickerQaPrefix", { name: personDisplayLabel(ticket.qa) })}
            </span>
          </span>
        )}

        {ticket.epic && (
          <span className="inline-flex items-center gap-1 rounded-md bg-background/80 border px-1.5 py-0.5 text-muted-foreground">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: ticket.epic.color }}
            />
            <span className="truncate max-w-28">{ticket.epic.title}</span>
          </span>
        )}

        {ticket.labels.slice(0, 3).map((label) => (
          <span
            key={label.id}
            className="inline-flex items-center rounded-full px-2 py-0.5 font-medium text-white"
            style={{ backgroundColor: label.color }}
          >
            {label.title}
          </span>
        ))}
      </div>
    );
  };

  if (selectedTicket) {
    const scheduleLabel = formatScheduleChip(
      selectedTicket,
      locale,
      selectedTicket.quarter ? t("eoqChip", { quarter: selectedTicket.quarter }) : "",
    );
    return (
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs font-medium text-muted-foreground">
          {t("composerSelectTicket")}
        </Label>
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-3 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              {selectedTicket.ticketKey && (
                <Badge
                  variant="secondary"
                  className="font-mono text-xs h-5 px-1.5 shrink-0"
                >
                  {selectedTicket.ticketKey}
                </Badge>
              )}
              <span className="text-sm font-medium leading-snug text-foreground">
                {selectedTicket.title}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs gap-1 shrink-0"
              onClick={() => onSelect("")}
            >
              <X size={12} />
              <span>{t("pickerChangeTicket")}</span>
            </Button>
          </div>
          {renderTicketMetadata(selectedTicket)}
          {scheduleLabel && (
            <div className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300">
              <CalendarClock size={12} className="shrink-0" />
              <span>{scheduleLabel}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-medium text-muted-foreground">
          {t("composerSelectTicket")}
        </Label>
        {!loading && tickets.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {t("pickerShowingCount", { shown: filteredTickets.length, total: tickets.length })}
          </span>
        )}
      </div>

      <div className="rounded-xl border bg-muted/15 overflow-hidden">
        {/* Search + multi-filter trigger bar */}
        <div className="flex items-center gap-1.5 p-2 border-b bg-background">
          <div className="relative flex-1 min-w-0">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
            />
            <Input
              value={filters.query}
              onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              placeholder={t("pickerSearchPlaceholder")}
              className="h-8 pl-8 pr-7 text-xs bg-background"
            />
            {filters.query && (
              <button
                type="button"
                aria-label={tCommon("clear")}
                onClick={() => setFilters((prev) => ({ ...prev, query: "" }))}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <Button
            type="button"
            variant={filtersOpen || filterCount > 0 ? "secondary" : "outline"}
            size="sm"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className="h-8 px-2.5 text-xs gap-1.5 shrink-0"
          >
            <SlidersHorizontal size={13} />
            <span>{t("filter")}</span>
            {filterCount > 0 && (
              <Badge variant="default" className="h-4 min-w-4 px-1 text-xs">
                {filterCount}
              </Badge>
            )}
          </Button>
        </div>

        {/* Collapsible multi-filter panel */}
        {filtersOpen && (
          <div className="p-2.5 border-b bg-muted/25 flex flex-col gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("filterStatus")}
                </span>
                <Select
                  items={listItems}
                  value={filters.listId}
                  onValueChange={(val) =>
                    setFilters((prev) => ({ ...prev, listId: val ?? "all" }))
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      {tFilters("all")}
                    </SelectItem>
                    {pickerOptions.lists.map((l) => (
                      <SelectItem key={l.id} value={l.id} className="text-xs">
                        {l.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("pickerAssignee")}
                </span>
                <Select
                  items={assigneeItems}
                  value={filters.assigneeId}
                  onValueChange={(val) =>
                    setFilters((prev) => ({ ...prev, assigneeId: val ?? "all" }))
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      {tFilters("all")}
                    </SelectItem>
                    <SelectItem value="unassigned" className="text-xs">
                      {t("pickerUnassigned")}
                    </SelectItem>
                    {pickerOptions.assignees.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs">
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("pickerQa")}
                </span>
                <Select
                  items={qaItems}
                  value={filters.qaId}
                  onValueChange={(val) =>
                    setFilters((prev) => ({ ...prev, qaId: val ?? "all" }))
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      {tFilters("all")}
                    </SelectItem>
                    <SelectItem value="unassigned" className="text-xs">
                      {t("pickerUnassigned")}
                    </SelectItem>
                    {pickerOptions.qas.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs">
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("pickerPriority")}
                </span>
                <Select
                  items={priorityItems}
                  value={filters.priority}
                  onValueChange={(val) =>
                    setFilters((prev) => ({ ...prev, priority: val ?? "all" }))
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["all", "urgent", "high", "medium", "low", "none"] as const).map((p) => (
                      <SelectItem key={p} value={p} className="text-xs">
                        {tPriority(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {pickerOptions.epics.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("pickerEpic")}
                  </span>
                  <Select
                    items={epicItems}
                    value={filters.epicId}
                    onValueChange={(val) =>
                      setFilters((prev) => ({ ...prev, epicId: val ?? "all" }))
                    }
                  >
                    <SelectTrigger className="h-8 text-xs w-full bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all" className="text-xs">
                        {tFilters("all")}
                      </SelectItem>
                      <SelectItem value="none" className="text-xs">
                        {t("pickerNoEpic")}
                      </SelectItem>
                      {pickerOptions.epics.map((ep) => (
                        <SelectItem key={ep.id} value={ep.id} className="text-xs">
                          {ep.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("pickerSchedule")}
                </span>
                <Select
                  items={scheduleItems}
                  value={filters.schedule}
                  onValueChange={(val) =>
                    setFilters((prev) => ({
                      ...prev,
                      schedule: (val as TicketScheduleFilter | null) ?? "all",
                    }))
                  }
                >
                  <SelectTrigger className="h-8 text-xs w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      {tFilters("all")}
                    </SelectItem>
                    <SelectItem value="unscheduled" className="text-xs">
                      {t("pickerScheduleUnscheduled")}
                    </SelectItem>
                    <SelectItem value="scheduled" className="text-xs">
                      {t("pickerScheduleScheduled")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {pickerOptions.labels.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("pickerLabels")}
                </span>
                <div className="flex flex-wrap gap-1">
                  {pickerOptions.labels.map((label) => {
                    const active = filters.labelIds.includes(label.id);
                    return (
                      <Badge
                        key={label.id}
                        render={<button type="button" />}
                        aria-pressed={active}
                        onClick={() => toggleLabel(label.id)}
                        className={cn(
                          "cursor-pointer text-white text-xs transition-opacity",
                          active
                            ? "opacity-100 ring-2 ring-offset-1 ring-ring"
                            : "opacity-50 hover:opacity-80",
                        )}
                        style={{ backgroundColor: label.color }}
                      >
                        {label.title}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            )}

            {filterCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFilters((prev) => ({ ...EMPTY_TICKET_PICKER_FILTERS, query: prev.query }))}
                className="h-7 px-2 text-xs gap-1 self-start text-muted-foreground"
              >
                <X size={12} />
                <span>{t("filterClear")}</span>
              </Button>
            )}
          </div>
        )}

        {/* Active structured filter summary chips when collapsed or open */}
        {filterCount > 0 && (
          <div className="px-2.5 py-1.5 border-b bg-background/60 flex flex-wrap items-center gap-1">
            {filters.listId !== "all" && (
              <Badge
                variant="secondary"
                render={<button type="button" />}
                onClick={() => setFilters((prev) => ({ ...prev, listId: "all" }))}
                className="h-6 gap-1 text-xs cursor-pointer"
              >
                <span>{String(listItems[filters.listId] ?? filters.listId)}</span>
                <X size={11} />
              </Badge>
            )}
            {filters.assigneeId !== "all" && (
              <Badge
                variant="secondary"
                render={<button type="button" />}
                onClick={() => setFilters((prev) => ({ ...prev, assigneeId: "all" }))}
                className="h-6 gap-1 text-xs cursor-pointer"
              >
                <span>{String(assigneeItems[filters.assigneeId] ?? filters.assigneeId)}</span>
                <X size={11} />
              </Badge>
            )}
            {filters.qaId !== "all" && (
              <Badge
                variant="secondary"
                render={<button type="button" />}
                onClick={() => setFilters((prev) => ({ ...prev, qaId: "all" }))}
                className="h-6 gap-1 text-xs cursor-pointer"
              >
                <span>
                  {t("pickerQaPrefix", {
                    name: String(qaItems[filters.qaId] ?? filters.qaId),
                  })}
                </span>
                <X size={11} />
              </Badge>
            )}
            {filters.priority !== "all" && (
              <Badge
                variant="secondary"
                render={<button type="button" />}
                onClick={() => setFilters((prev) => ({ ...prev, priority: "all" }))}
                className="h-6 gap-1 text-xs cursor-pointer"
              >
                <span>{String(priorityItems[filters.priority] ?? filters.priority)}</span>
                <X size={11} />
              </Badge>
            )}
            {filters.epicId !== "all" && (
              <Badge
                variant="secondary"
                render={<button type="button" />}
                onClick={() => setFilters((prev) => ({ ...prev, epicId: "all" }))}
                className="h-6 gap-1 text-xs cursor-pointer"
              >
                <span>{String(epicItems[filters.epicId] ?? filters.epicId)}</span>
                <X size={11} />
              </Badge>
            )}
            {filters.schedule !== "all" && (
              <Badge
                variant="secondary"
                render={<button type="button" />}
                onClick={() => setFilters((prev) => ({ ...prev, schedule: "all" }))}
                className="h-6 gap-1 text-xs cursor-pointer"
              >
                <span>{String(scheduleItems[filters.schedule] ?? filters.schedule)}</span>
                <X size={11} />
              </Badge>
            )}
            {filters.labelIds.map((labelId) => {
              const label = pickerOptions.labels.find((l) => l.id === labelId);
              if (!label) return null;
              return (
                <Badge
                  key={labelId}
                  render={<button type="button" />}
                  onClick={() => toggleLabel(labelId)}
                  className="h-6 gap-1 text-xs text-white cursor-pointer border-transparent"
                  style={{ backgroundColor: label.color }}
                >
                  <span>{label.title}</span>
                  <X size={11} />
                </Badge>
              );
            })}
          </div>
        )}

        {/* Scrollable easy-to-read ticket rows */}
        <div className="max-h-60 overflow-y-auto divide-y bg-background">
          {loading ? (
            <p className="p-4 text-xs text-muted-foreground text-center">{t("loading")}</p>
          ) : tickets.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground text-center">
              {t("composerNoTickets")}
            </p>
          ) : filteredTickets.length === 0 ? (
            <div className="p-4 flex flex-col items-center gap-2 text-center">
              <p className="text-xs text-muted-foreground">{t("pickerNoMatches")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFilters(EMPTY_TICKET_PICKER_FILTERS)}
                className="h-7 px-2.5 text-xs"
              >
                {t("filterClear")}
              </Button>
            </div>
          ) : (
            filteredTickets.map((ticket) => {
              const scheduleLabel = formatScheduleChip(
                ticket,
                locale,
                ticket.quarter ? t("eoqChip", { quarter: ticket.quarter }) : "",
              );
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onSelect(ticket.id)}
                  className="w-full text-left px-3 py-2.5 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none transition-colors flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      {ticket.ticketKey && (
                        <Badge
                          variant="secondary"
                          className="font-mono text-xs h-5 px-1.5 shrink-0"
                        >
                          {ticket.ticketKey}
                        </Badge>
                      )}
                      <span className="text-sm font-medium leading-snug text-foreground line-clamp-2">
                        {ticket.title}
                      </span>
                    </div>
                    {scheduleLabel ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300 shrink-0">
                        <CalendarClock size={11} className="shrink-0" />
                        <span>{scheduleLabel}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground shrink-0">
                        {t("pickerScheduleUnscheduled")}
                      </span>
                    )}
                  </div>
                  {renderTicketMetadata(ticket)}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
