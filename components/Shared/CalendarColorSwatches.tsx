"use client";

import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CALENDAR_COLOR_PALETTE,
  contrastTextOnHex,
} from "@/lib/calendar/colors";
import { cn } from "@/lib/utils";

export function CalendarColorSwatches({
  value,
  onChange,
  label,
  defaultLabel,
  disabled = false,
  compact = false,
}: {
  value: string | null;
  onChange: (next: string | null) => void;
  label: string;
  defaultLabel: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const activeHex = value?.toLowerCase() ?? null;

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={label}>
      {CALENDAR_COLOR_PALETTE.map((swatch) => {
        const selected = activeHex === swatch.hex.toLowerCase();
        return (
          <button
            key={swatch.hex}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${label}: ${swatch.name}`}
            disabled={disabled}
            onClick={() => onChange(selected ? null : swatch.hex)}
            className={cn(
              "rounded-full flex items-center justify-center transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 cursor-pointer disabled:opacity-50",
              compact ? "size-5" : "size-6",
              selected ? "ring-2 ring-foreground ring-offset-1 scale-105" : "hover:scale-105",
            )}
            style={{ backgroundColor: swatch.hex }}
          >
            {selected && (
              <Check
                size={compact ? 11 : 12}
                strokeWidth={2.5}
                style={{ color: contrastTextOnHex(swatch.hex) }}
              />
            )}
          </button>
        );
      })}
      {activeHex && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={disabled}
          onClick={() => onChange(null)}
          aria-label={defaultLabel}
          className="h-6 px-1.5 text-xs gap-1 text-muted-foreground"
        >
          <RotateCcw size={11} />
          {!compact && <span>{defaultLabel}</span>}
        </Button>
      )}
    </div>
  );
}
