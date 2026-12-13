"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { useTranslations } from "next-intl";
import { KikiLogo } from "@/components/Shared/KikiLogo/KikiLogo";
import { cn } from "@/lib/utils";
import { tasks } from "../BentoSection/BentoSection.data";

// Each demo ticket names its own list key, so the columns are picked by position: to do, in progress, done.
const COLUMNS = [
  { header: "task2List", items: [1, 3] },
  { header: "task1List", items: [0, 4] },
  { header: "task3List", items: [2, 5] },
] as const;
const DOTS = ["bg-sky-400", "bg-violet-400", "bg-emerald-400"] as const;

/** A small, drawn board: what the product looks like, without a screenshot to keep up to date. */
export function HeroPreview() {
  const t = useTranslations("bentoDemo");

  return (
    <div aria-hidden className="relative mx-auto mt-16 w-full max-w-4xl px-1 text-left [perspective:1400px]">
      <div className="pointer-events-none absolute -inset-x-6 -bottom-10 top-10 -z-10 rounded-[3rem] bg-gradient-to-b from-violet-500/25 via-sky-500/10 to-transparent blur-3xl" />
      <div className="mk-float rounded-2xl border border-foreground/10 bg-card/60 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] backdrop-blur-xl [transform:rotateX(6deg)] sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-foreground/10 px-4 py-3">
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="ml-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <KikiLogo size={12} />
            Kiki
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:gap-4 sm:p-5">
          {COLUMNS.map(({ header, items }, column) => (
            <div
              key={header}
              className={cn("min-w-0 space-y-2.5 rounded-xl bg-foreground/[0.03] p-2.5 sm:p-3", column === 2 && "hidden sm:block")}
            >
              <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-muted-foreground sm:text-xs">
                <span className={cn("size-1.5 rounded-full", DOTS[column])} />
                <span className="truncate">{t(header)}</span>
              </div>
              {items
                .map((index) => tasks[index])
                .map((task) => (
                  <div
                    key={task.title}
                    className="rounded-lg border border-foreground/10 bg-background/70 p-2.5 shadow-sm sm:p-3"
                  >
                    <div className="flex items-start gap-1.5">
                      {task.done ? (
                        <CheckCircle2 size={13} className="mt-px shrink-0 text-emerald-400" />
                      ) : (
                        <Circle size={13} className="mt-px shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0 text-xs font-medium leading-snug">{t(task.title)}</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1">
                      <span className="h-1 w-8 rounded-full bg-violet-400/60" />
                      <span className="h-1 w-5 rounded-full bg-sky-400/50" />
                    </div>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
