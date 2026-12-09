"use client";

import { useState, type ComponentProps } from "react";
import { Check, Palette, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CALENDAR_COLOR_PALETTE,
  DEFAULT_CALENDAR_COLORS,
  contrastTextOnHex,
  saveCalendarColorPrefs,
  type CalendarColorCategory,
  type CalendarColorPrefs,
} from "@/lib/calendar/colors";
import { cn } from "@/lib/utils";

export type CalendarColorsPopoverProps = {
  prefs: CalendarColorPrefs;
  onChange: (next: CalendarColorPrefs) => void;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  anchor?: ComponentProps<typeof PopoverContent>["anchor"];
  hideTrigger?: boolean;
};

const CATEGORIES: { key: CalendarColorCategory; labelKey: "colorsTasks" | "colorsWork" | "colorsAfterHours" }[] = [
  { key: "tasks", labelKey: "colorsTasks" },
  { key: "work", labelKey: "colorsWork" },
  { key: "afterHours", labelKey: "colorsAfterHours" },
];

export function CalendarColorsPopover({
  prefs,
  onChange,
  disabled = false,
  open,
  onOpenChange,
  anchor,
  hideTrigger = false,
}: CalendarColorsPopoverProps) {
  const t = useTranslations("calendar");
  const [saving, setSaving] = useState(false);

  const isDefault =
    prefs.tasks.toLowerCase() === DEFAULT_CALENDAR_COLORS.tasks &&
    prefs.work.toLowerCase() === DEFAULT_CALENDAR_COLORS.work &&
    prefs.afterHours.toLowerCase() === DEFAULT_CALENDAR_COLORS.afterHours;

  const applyPatch = async (patch: Partial<Pick<CalendarColorPrefs, CalendarColorCategory>>) => {
    const previous = prefs;
    const optimistic: CalendarColorPrefs = { ...prefs, ...patch };
    onChange(optimistic);
    setSaving(true);
    const res = await saveCalendarColorPrefs(patch);
    setSaving(false);
    if (!res.ok) {
      onChange(previous);
      toast.error(t("colorsSaveError"));
      return;
    }
    onChange(res.data);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {!hideTrigger && (
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              className="h-8 text-xs gap-1.5 cursor-pointer"
              data-testid="calendar-colors-trigger"
            >
              <Palette className="h-3.5 w-3.5" />
              <span>{t("colorsButton")}</span>
              <span className="flex items-center gap-0.5" aria-hidden="true">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: prefs.tasks }}
                />
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: prefs.work }}
                />
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: prefs.afterHours }}
                />
              </span>
            </Button>
          }
        />
      )}
      <PopoverContent
        align={hideTrigger ? "end" : "start"}
        anchor={anchor}
        className="w-72 p-3 flex flex-col gap-3"
      >
        <PopoverHeader>
          <PopoverTitle className="text-sm font-semibold">{t("colorsTitle")}</PopoverTitle>
          <p className="text-xs text-muted-foreground">{t("colorsSubtitle")}</p>
        </PopoverHeader>

        <div className="flex flex-col gap-3">
          {CATEGORIES.map(({ key, labelKey }) => {
            const currentHex = prefs[key].toLowerCase();
            const categoryLabel = t(labelKey);
            return (
              <div key={key} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">{categoryLabel}</span>
                  <span
                    className="size-2.5 rounded-full border border-border/60"
                    style={{ backgroundColor: currentHex }}
                    aria-hidden="true"
                  />
                </div>
                <div
                  className="grid grid-cols-8 gap-1.5"
                  role="radiogroup"
                  aria-label={categoryLabel}
                >
                  {CALENDAR_COLOR_PALETTE.map((swatch) => {
                    const selected = currentHex === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`${categoryLabel}: ${swatch.name}`}
                        disabled={saving}
                        onClick={() => applyPatch({ [key]: swatch.hex })}
                        className={cn(
                          "size-6 rounded-full flex items-center justify-center transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 cursor-pointer",
                          selected ? "ring-2 ring-foreground ring-offset-1 scale-105" : "hover:scale-105",
                        )}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {selected && (
                          <Check
                            size={12}
                            strokeWidth={2.5}
                            style={{ color: contrastTextOnHex(swatch.hex) }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end pt-1 border-t border-border/60">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isDefault || saving}
            onClick={() => applyPatch({ ...DEFAULT_CALENDAR_COLORS })}
            className="text-xs gap-1"
          >
            <RotateCcw size={12} />
            <span>{t("colorsReset")}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
