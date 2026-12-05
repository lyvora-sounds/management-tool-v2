"use client"

import * as React from "react"
import { enUS, es } from "date-fns/locale"
import { CalendarDays } from "lucide-react"
import { useLocale } from "next-intl"

import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { dateLocale } from "@/i18n/routing"
import { cn } from "@/lib/utils"

/** `YYYY-MM-DD` to a local date at noon (so the time zone never moves the day), and back. */
const parse = (value: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : undefined
}
const format = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`

type DateFieldProps = {
  /** `YYYY-MM-DD`, or empty. */
  value: string
  /** Same shape as a native date input's onChange: read `event.target.value`. */
  onChange?: (event: { target: { value: string } }) => void
  disabled?: boolean
  id?: string
  className?: string
  "aria-label"?: string
}

/**
 * The library's calendar in a popover with the surface of `<input type="date">`: the same `YYYY-MM-DD` value and
 * `onChange(event.target.value)`, but the same picker in every browser, in the language of the app.
 */
export function DateField({ value, onChange, disabled, id, className, "aria-label": ariaLabel }: DateFieldProps) {
  const locale = useLocale()
  const [open, setOpen] = React.useState(false)
  const selected = parse(value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          "inline-flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
          !selected && "text-muted-foreground",
          className,
        )}
      >
        <span>{selected ? selected.toLocaleDateString(dateLocale(locale), { day: "numeric", month: "short", year: "numeric" }) : "—"}</span>
        <CalendarDays size={15} aria-hidden className="shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          locale={locale === "es" ? es : enUS}
          onDayClick={(day) => {
            onChange?.({ target: { value: format(day) } })
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
