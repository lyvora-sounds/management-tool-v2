"use client";

import { useMemo, type ReactNode } from "react";
import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dateLocale } from "@/i18n/routing";
import type { CalendarFilterPersonOption } from "@/lib/calendar/filters";
import { getZoneAbbreviation } from "@/lib/calendar/timeZones";

export type CalendarTimeZonePopoverProps = {
  timeZone: string;
  secondaryTimeZone: string | null;
  commonTimeZones: string[];
  timeZoneItems: Record<string, ReactNode>;
  peopleWithTimeZone: CalendarFilterPersonOption[];
  compareItems: Record<string, ReactNode>;
  compareSelectValue: string;
  onPrimaryTimeZoneChange: (nextTz: string | null) => void;
  onCompareZoneChange: (val: string | null) => void;
};

export function CalendarTimeZonePopover({
  timeZone,
  secondaryTimeZone,
  commonTimeZones,
  timeZoneItems,
  peopleWithTimeZone,
  compareItems,
  compareSelectValue,
  onPrimaryTimeZoneChange,
  onCompareZoneChange,
}: CalendarTimeZonePopoverProps) {
  const locale = useLocale();
  const loc = dateLocale(locale);
  const t = useTranslations("calendar");

  const chipLabel = useMemo(() => {
    const now = new Date();
    const primaryAbbr = getZoneAbbreviation(now, timeZone, loc);
    if (secondaryTimeZone && secondaryTimeZone !== timeZone) {
      const secondaryAbbr = getZoneAbbreviation(now, secondaryTimeZone, loc);
      return `${primaryAbbr} + ${secondaryAbbr}`;
    }
    return primaryAbbr;
  }, [timeZone, secondaryTimeZone, loc]);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={t("timeZoneChipAria", { zone: chipLabel })}
            className="h-8 text-xs gap-1.5 font-normal text-muted-foreground hover:text-foreground cursor-pointer"
            data-testid="calendar-timezone-trigger"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span>{chipLabel}</span>
          </Button>
        }
      />
      <PopoverContent align="start" className="w-80 p-3 flex flex-col gap-3">
        <PopoverHeader>
          <PopoverTitle className="text-sm font-semibold">{t("timeZoneLabel")}</PopoverTitle>
        </PopoverHeader>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs font-medium text-muted-foreground">
            {t("timeZoneLabel")}
          </Label>
          <Select
            items={timeZoneItems}
            value={timeZone}
            onValueChange={onPrimaryTimeZoneChange}
          >
            <SelectTrigger
              size="sm"
              aria-label={t("timeZoneLabel")}
              className="h-8 text-xs w-full bg-background"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {commonTimeZones.map((tz) => (
                <SelectItem key={tz} value={tz} className="text-xs">
                  {timeZoneItems[tz]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs font-medium text-muted-foreground">
            {t("compareZoneLabel")}
          </Label>
          <Select
            items={compareItems}
            value={compareSelectValue}
            onValueChange={onCompareZoneChange}
          >
            <SelectTrigger
              size="sm"
              aria-label={t("compareZoneLabel")}
              className="h-8 text-xs w-full bg-background"
            >
              <SelectValue placeholder={t("compareZonePlaceholder")} />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="__none__" className="text-xs">
                {t("compareZoneNone")}
              </SelectItem>
              {peopleWithTimeZone.length > 0 && (
                <SelectGroup>
                  <SelectLabel>{t("compareTeammatesGroup")}</SelectLabel>
                  {peopleWithTimeZone.map((person) => {
                    const key = `person:${person.id}`;
                    return (
                      <SelectItem key={key} value={key} className="text-xs">
                        {compareItems[key]}
                      </SelectItem>
                    );
                  })}
                </SelectGroup>
              )}
              <SelectGroup>
                <SelectLabel>{t("compareAllZonesGroup")}</SelectLabel>
                {commonTimeZones.map((tz) => {
                  const key = `tz:${tz}`;
                  return (
                    <SelectItem key={key} value={key} className="text-xs">
                      {compareItems[key]}
                    </SelectItem>
                  );
                })}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </PopoverContent>
    </Popover>
  );
}
