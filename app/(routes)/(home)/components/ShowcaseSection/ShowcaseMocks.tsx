"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { tasks } from "../BentoSection/BentoSection.data";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const STATUS = ["bg-sky-400/20 text-sky-600 dark:text-sky-300", "bg-violet-400/20 text-violet-700 dark:text-violet-300", "bg-emerald-400/20 text-emerald-300"] as const;
const STATUS_OF = [1, 2, 0, 0, 1, 0] as const; // per demo ticket: in progress, to do or done, by position
const BAR = ["from-violet-500 to-violet-400", "from-sky-500 to-sky-400", "from-pink-500 to-pink-400", "from-emerald-500 to-emerald-400", "from-amber-500 to-amber-400"] as const;

/** Every mock is a drawn piece of the product in one pane of the same height, so switching tabs does not jump. */
export function BoardMock() {
  const t = useTranslations("bentoDemo");
  const columns = [
    { header: "task2List", items: [1, 3], dot: "bg-sky-400" },
    { header: "task1List", items: [0, 4], dot: "bg-violet-400" },
    { header: "task3List", items: [2, 5], dot: "bg-emerald-400" },
  ] as const;
  return (
    <div className="grid h-full grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:gap-4 sm:p-6">
      {columns.map(({ header, items, dot }, column) => (
        <div key={header} className={cn("space-y-2.5 rounded-xl bg-foreground/[0.03] p-3", column === 2 && "hidden sm:block")}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className={cn("size-1.5 rounded-full", dot)} />
            {t(header)}
          </div>
          {items.map((index) => (
            <div key={index} className="rounded-lg border border-foreground/10 bg-background/70 p-3 shadow-sm">
              <div className="flex items-start gap-1.5">
                {tasks[index].done ? <CheckCircle2 size={13} className="mt-px shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Circle size={13} className="mt-px shrink-0 text-muted-foreground" />}
                <span className="text-xs font-medium leading-snug">{t(tasks[index].title)}</span>
              </div>
              <div className="mt-3 flex gap-1">
                <span className="h-1.5 w-8 rounded-full bg-violet-400/60" />
                <span className="h-1.5 w-5 rounded-full bg-sky-400/50" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ListMock() {
  const t = useTranslations("bentoDemo");
  const tl = useTranslations("landing");
  const tDays = useTranslations("weekdays");
  return (
    <div className="h-full p-4 sm:p-6">
      <div className="grid grid-cols-[1fr_auto_3.5rem] gap-3 border-b border-foreground/10 px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:grid-cols-[1fr_7rem_4rem]">
        <span>{tl("listTicketCol")}</span>
        <span>{tl("listStatusCol")}</span>
        <span className="text-right">{tl("listDueCol")}</span>
      </div>
      {tasks.map((task, index) => (
        <div
          key={task.title}
          className="grid grid-cols-[1fr_auto_3.5rem] items-center gap-3 border-b border-foreground/5 px-3 py-3 text-xs last:border-0 sm:grid-cols-[1fr_7rem_4rem]"
        >
          <span className="flex min-w-0 items-center gap-2">
            {task.done ? <CheckCircle2 size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Circle size={13} className="shrink-0 text-muted-foreground" />}
            <span className={cn("truncate font-medium", task.done && "text-muted-foreground line-through")}>{t(task.title)}</span>
          </span>
          <span className={cn("w-fit rounded-full px-2 py-0.5 text-[11px]", STATUS[STATUS_OF[index]])}>{t(task.list)}</span>
          <span className="text-right text-muted-foreground">{tDays(WEEKDAYS[(index * 2) % 5])}</span>
        </div>
      ))}
    </div>
  );
}

const EVENTS: Record<number, { label: number; color: string }[]> = {
  2: [{ label: 0, color: "bg-violet-500/80" }],
  4: [{ label: 1, color: "bg-sky-500/80" }, { label: 3, color: "bg-pink-500/80" }],
  9: [{ label: 2, color: "bg-emerald-500/80" }],
  11: [{ label: 4, color: "bg-amber-500/80" }],
  16: [{ label: 0, color: "bg-violet-500/80" }, { label: 5, color: "bg-sky-500/80" }],
  18: [{ label: 3, color: "bg-pink-500/80" }],
  23: [{ label: 1, color: "bg-sky-500/80" }],
};

export function CalendarMock() {
  const t = useTranslations("bentoDemo");
  const tDays = useTranslations("weekdays");
  return (
    <div className="h-full p-4 sm:p-6">
      <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] text-muted-foreground">
        {WEEKDAYS.map((day) => (
          <span key={day}>{tDays(day)}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 28 }, (_, day) => (
          <div key={day} className={cn("min-h-[3.2rem] rounded-lg p-1.5 sm:min-h-[3.6rem]", day === 10 ? "bg-violet-500/15 ring-1 ring-violet-400/40" : "bg-foreground/[0.04]")}>
            <span className="text-[10px] text-muted-foreground">{day + 1}</span>
            {(EVENTS[day] ?? []).map((event) => (
              <span key={event.label} className={cn("mt-0.5 hidden truncate rounded px-1 py-0.5 text-[9px] font-medium text-white sm:block", event.color)}>
                {t(tasks[event.label].title)}
              </span>
            ))}
            {(EVENTS[day] ?? []).map((event) => (
              <span key={event.label} className={cn("mt-1 mr-0.5 inline-block size-1.5 rounded-full sm:hidden", event.color)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const ROWS = [
  { task: 0, from: 2, to: 38 },
  { task: 1, from: 20, to: 58 },
  { task: 4, from: 40, to: 80 },
  { task: 2, from: 62, to: 96 },
] as const;

export function RoadmapMock() {
  const t = useTranslations("bentoDemo");
  const tDays = useTranslations("weekdays");
  return (
    <div className="relative h-full p-4 sm:p-6">
      <div className="mb-3 grid grid-cols-7 text-center text-[11px] text-muted-foreground">
        {WEEKDAYS.map((day) => (
          <span key={day}>{tDays(day)}</span>
        ))}
      </div>
      <div className="relative space-y-3">
        <div className="pointer-events-none absolute inset-0 grid grid-cols-7">
          {WEEKDAYS.map((day) => (
            <span key={day} className="border-l border-foreground/5" />
          ))}
        </div>
        {ROWS.map(({ task, from, to }, index) => (
          <div key={task} className="relative h-9">
            <div
              className={cn("absolute inset-y-0 flex items-center rounded-lg bg-gradient-to-r px-3 text-xs font-medium text-white shadow-lg", BAR[index])}
              style={{ left: `${from}%`, width: `${to - from}%` }}
            >
              <span className="truncate">{t(tasks[task].title)}</span>
            </div>
          </div>
        ))}
        {/* Dependency lines: a ticket waits for the one before it. */}
        <svg aria-hidden viewBox="0 0 100 180" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
          {[0, 1, 2].map((row) => {
            const y1 = row * 48 + 18;
            const y2 = (row + 1) * 48 + 18;
            const x1 = ROWS[row].to;
            const x2 = ROWS[row + 1].from;
            return (
              <path
                key={row}
                d={`M ${x1} ${y1} C ${x1 + 5} ${y1}, ${x2 - 5} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
                className="text-foreground/50"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
