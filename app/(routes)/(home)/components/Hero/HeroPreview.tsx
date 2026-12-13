"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Bell, Calendar, CheckCircle2, CheckSquare, Circle, LayoutDashboard, Sparkles, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { WindowFrame } from "@/components/Shared/Marketing/WindowFrame";
import { cn } from "@/lib/utils";
import { tasks } from "../BentoSection/BentoSection.data";

// Each demo ticket names its own list key, so the columns are picked by position: to do, in progress, done.
const COLUMNS = [
  { header: "task2List", items: [1, 3] },
  { header: "task1List", items: [0, 4] },
  { header: "task3List", items: [2, 5] },
] as const;
const DOTS = ["bg-sky-400", "bg-violet-400", "bg-emerald-400"] as const;
const CHIPS = [
  ["bg-violet-400/70", "bg-sky-400/60"],
  ["bg-pink-400/70", "bg-amber-300/60"],
  ["bg-emerald-400/70", "bg-sky-400/60"],
] as const;
const AVATARS = ["bg-violet-500", "bg-sky-500", "bg-pink-500", "bg-amber-500"] as const;

/** A drawn board with the app around it: what the product looks like, without a screenshot to keep up to date. */
export function HeroPreview() {
  const t = useTranslations("bentoDemo");
  const tl = useTranslations("landing");
  const reduce = useReducedMotion();
  // The window tilts a little toward the pointer, with a spring so it settles smoothly.
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateY = useSpring(useTransform(px, [0, 1], [-7, 7]), { stiffness: 120, damping: 18 });
  const rotateX = useSpring(useTransform(py, [0, 1], [10, 2]), { stiffness: 120, damping: 18 });

  return (
    <div
      aria-hidden
      className="relative mx-auto mt-20 w-full max-w-5xl px-1 text-left"
      onPointerMove={(event) => {
        if (reduce) return;
        const box = event.currentTarget.getBoundingClientRect();
        px.set((event.clientX - box.left) / box.width);
        py.set((event.clientY - box.top) / box.height);
      }}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
      }}
    >
      <div className="pointer-events-none absolute -inset-x-10 -bottom-12 top-12 -z-10 rounded-[3rem] bg-gradient-to-b from-violet-500/30 via-sky-500/10 to-transparent blur-3xl" />

      <div className="[perspective:1600px]">
        <motion.div style={reduce ? { rotateX: 5 } : { rotateX, rotateY }}>
        <WindowFrame>
          <div className="flex">
            <div className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r border-foreground/10 py-4 sm:flex">
              {[LayoutDashboard, CheckSquare, Calendar, Users].map((Icon, index) => (
                <span
                  key={index}
                  className={cn("rounded-lg p-2", index === 0 ? "bg-violet-500/20 text-violet-700 dark:text-violet-300" : "text-muted-foreground")}
                >
                  <Icon size={16} />
                </span>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between px-3 pt-3 sm:px-5 sm:pt-4">
                <span className="text-sm font-semibold">{tl("previewBoardTitle")}</span>
                <span className="flex -space-x-2">
                  {AVATARS.map((color) => (
                    <span key={color} className={cn("size-6 rounded-full border-2 border-card", color)} />
                  ))}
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
                      <span className="ml-auto rounded-full bg-foreground/10 px-1.5 text-[10px]">{items.length}</span>
                    </div>
                    {items
                      .map((index) => ({ task: tasks[index], index }))
                      .map(({ task, index }) => (
                        <div key={task.title} className="rounded-lg border border-foreground/10 bg-background/70 p-2.5 shadow-sm sm:p-3">
                          <div className="flex items-start gap-1.5">
                            {task.done ? (
                              <CheckCircle2 size={13} className="mt-px shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle size={13} className="mt-px shrink-0 text-muted-foreground" />
                            )}
                            <span className="min-w-0 text-xs font-medium leading-snug">{t(task.title)}</span>
                          </div>
                          <div className="mt-3 flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <span className={cn("h-1.5 w-8 rounded-full", CHIPS[index % 3][0])} />
                              <span className={cn("h-1.5 w-5 rounded-full", CHIPS[index % 3][1])} />
                            </span>
                            <span className={cn("size-4 rounded-full", AVATARS[index % 4])} />
                          </div>
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </WindowFrame>
        </motion.div>
      </div>

      {/* Two cards in front of the window: the product speaking to you. */}
      <div
        className="mk-float absolute -left-2 top-6 hidden items-center gap-2.5 rounded-2xl border border-foreground/10 bg-card/80 py-2.5 pl-3 pr-4 shadow-2xl backdrop-blur-xl md:flex lg:-left-10"
        style={{ animationDelay: "-2s" }}
      >
        <span className="rounded-lg bg-sky-500/20 p-1.5 text-sky-600 dark:text-sky-300">
          <Bell size={14} />
        </span>
        <span className="text-xs">
          <span className="block font-medium">{t("notif1")}</span>
          <span className="text-muted-foreground">{t("timeNow")}</span>
        </span>
      </div>
      <div
        className="mk-float absolute -bottom-6 right-2 flex items-center gap-2.5 rounded-2xl border border-violet-400/30 bg-card/90 py-2.5 pl-3 pr-4 shadow-[0_20px_60px_-20px_rgb(139_92_246/0.6)] backdrop-blur-xl sm:right-6 lg:-right-8"
        style={{ animationDelay: "-4s" }}
      >
        <span className="rounded-lg bg-gradient-to-br from-violet-500 to-pink-500 p-1.5 text-white">
          <Sparkles size={14} />
        </span>
        <span className="text-xs">
          <span className="block font-medium">{tl("previewKikiTitle")}</span>
          <span className="text-muted-foreground">{tl("previewKikiText")}</span>
        </span>
      </div>
    </div>
  );
}
