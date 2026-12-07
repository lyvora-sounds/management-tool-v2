"use client";

import type { ReactNode } from "react";
import { ListFilter, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { CalendarKind as CalendarFlavor } from "@/lib/availability/types";
import {
  EMPTY_CALENDAR_FILTERS,
  activeFilterCount,
  type CalendarFilters,
  type CalendarFilterOptions,
} from "@/lib/calendar/filters";

const FLAVORS: CalendarFlavor[] = ["work", "fun"];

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

/**
 * Checkbox row: the whole row is one native button (keyboard reachable), the
 * checkbox inside is purely visual, so the state is announced once via
 * `aria-pressed`.
 */
function FilterRow({
  checked,
  label,
  onToggle,
  leading,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
  leading?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onToggle}
      className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted transition-colors w-full text-left cursor-pointer"
    >
      <span aria-hidden="true" className="shrink-0">
        <Checkbox checked={checked} readOnly className="pointer-events-none shrink-0" />
      </span>
      {leading}
      <span className="text-xs truncate">{label}</span>
    </button>
  );
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {title}
      </span>
      <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">{children}</div>
    </div>
  );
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
  const count = activeFilterCount(filters);
  // An empty flavors list means "both", so the checkboxes read as checked.
  const activeFlavors = filters.flavors.length > 0 ? filters.flavors : FLAVORS;

  const toggleFlavor = (flavor: CalendarFlavor) => {
    const next = activeFlavors.includes(flavor)
      ? activeFlavors.filter((f) => f !== flavor)
      : [...activeFlavors, flavor];
    // Never leave zero flavors selected: that would mean "no constraint" again.
    if (next.length === 0) return;
    onChange({ ...filters, flavors: next.length === FLAVORS.length ? [] : next });
  };

  const toggleFrom = (current: string[], id: string) =>
    current.includes(id) ? current.filter((value) => value !== id) : [...current, id];

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 cursor-pointer">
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
      <PopoverContent align="start" className="w-80 p-3 flex flex-col gap-3">
        <FilterSection title={t("filterWorkFun")}>
          {FLAVORS.map((flavor) => (
            <FilterRow
              key={flavor}
              checked={activeFlavors.includes(flavor)}
              label={flavor === "work" ? tAvail("kindWork") : tAvail("kindFun")}
              onToggle={() => toggleFlavor(flavor)}
            />
          ))}
        </FilterSection>

        {options.boards.length > 0 && (
          <FilterSection title={t("filterBoards")}>
            {options.boards.map((board) => (
              <FilterRow
                key={board.id}
                checked={filters.boardIds.includes(board.id)}
                label={board.title}
                onToggle={() =>
                  onChange({ ...filters, boardIds: toggleFrom(filters.boardIds, board.id) })
                }
                leading={
                  <span
                    className="w-2 h-2 shrink-0 rounded-full"
                    style={{ backgroundColor: board.color ?? "#6366f1" }}
                  />
                }
              />
            ))}
          </FilterSection>
        )}

        {options.people.length > 0 && (
          <FilterSection title={t("filterPeople")}>
            {options.people.map((person) => (
              <FilterRow
                key={person.id}
                checked={filters.personIds.includes(person.id)}
                label={person.label}
                onToggle={() =>
                  onChange({ ...filters, personIds: toggleFrom(filters.personIds, person.id) })
                }
                leading={
                  <span className="w-4 h-4 shrink-0 rounded-full bg-primary/20 text-primary text-[9px] font-semibold flex items-center justify-center">
                    {getInitials(person.label)}
                  </span>
                }
              />
            ))}
          </FilterSection>
        )}

        {count > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange(EMPTY_CALENDAR_FILTERS)}
            className="h-8 text-xs gap-1 text-muted-foreground self-start"
          >
            <X size={12} />
            {t("filterClear")}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
