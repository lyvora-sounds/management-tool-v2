"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bell, CalendarDays, CheckCircle2, Circle, MessageSquare, Sparkles, Tag, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type Item = { id: string; icon: React.ReactNode; text: string; dot: string; ai?: boolean };
type Slot = { x: number; y: number; wide?: boolean };

// Where things can appear (percent of the section). Those marked `wide` only exist from tablet width up, so on a phone the
// text keeps its room (there, only the bottom edge is used). The left column of the text is left alone except for its top and bottom edges.
const SLOTS: Slot[] = [
  { x: 6, y: 10, wide: true },
  { x: 52, y: 11, wide: true },
  { x: 78, y: 13, wide: true },
  { x: 36, y: 14, wide: true },
  { x: 88, y: 27, wide: true },
  { x: 60, y: 24, wide: true },
  { x: 92, y: 46, wide: true },
  { x: 46, y: 42, wide: true },
  { x: 74, y: 60, wide: true },
  { x: 54, y: 76, wide: true },
  { x: 84, y: 84 },
  { x: 40, y: 93 },
  { x: 8, y: 90 },
  { x: 22, y: 82, wide: true },
];
// A fixed order that keeps two neighbours in time far apart in space.
const ORDER = [0, 8, 3, 11, 5, 2, 9, 12, 6, 1, 10, 4, 13, 7];
const MAX_VISIBLE = 8;
const EVERY_MS = 1300;

/**
 * The hero's background: tickets, notifications and Kiki's suggestions that come in one at a time in scattered places,
 * stay a few seconds and go. Each arrives as a dot that pings, then the chip. Decoration only: hidden from assistive
 * technology and still (a few chips, no timing) for people who prefer less motion.
 */
export function AmbientTickets() {
  const t = useTranslations("bentoDemo");
  const tl = useTranslations("landing");
  const tDays = useTranslations("weekdays");
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<{ key: number; slot: number; item: number }[]>([]);

  const items: Item[] = [
    { id: "t1", icon: <Circle size={12} />, text: t("task1"), dot: "bg-violet-500" },
    { id: "n1", icon: <Bell size={12} />, text: t("notif1"), dot: "bg-sky-500" },
    { id: "a1", icon: <Sparkles size={12} />, text: tl("previewKikiText"), dot: "bg-violet-500", ai: true },
    { id: "t2", icon: <Circle size={12} />, text: t("task2"), dot: "bg-sky-500" },
    { id: "l1", icon: <Tag size={12} />, text: t("labelUrgent"), dot: "bg-pink-500" },
    { id: "n2", icon: <MessageSquare size={12} />, text: t("notif2"), dot: "bg-amber-500" },
    { id: "a2", icon: <Sparkles size={12} />, text: tl("kikiP2T"), dot: "bg-violet-500", ai: true },
    { id: "t3", icon: <CheckCircle2 size={12} />, text: t("task3"), dot: "bg-emerald-500" },
    { id: "d1", icon: <CalendarDays size={12} />, text: `${tDays("fri")} · ${t("task4")}`, dot: "bg-amber-500" },
    { id: "n3", icon: <CheckCircle2 size={12} />, text: t("notif3"), dot: "bg-emerald-500" },
    { id: "a3", icon: <Sparkles size={12} />, text: tl("kikiP1T"), dot: "bg-violet-500", ai: true },
    { id: "t4", icon: <Circle size={12} />, text: t("task5"), dot: "bg-violet-500" },
    { id: "n5", icon: <UserPlus size={12} />, text: t("notif5"), dot: "bg-sky-500" },
    { id: "t5", icon: <CheckCircle2 size={12} />, text: t("task6"), dot: "bg-emerald-500" },
    { id: "p1", icon: <Circle size={12} />, text: t("subtasksProgress", { done: 2, total: 5 }), dot: "bg-pink-500" },
    { id: "a4", icon: <Sparkles size={12} />, text: tl("kikiP3T"), dot: "bg-violet-500", ai: true },
  ];

  useEffect(() => {
    if (reduce) return;
    let tick = 0;
    const timer = window.setInterval(() => {
      const slot = ORDER[tick % ORDER.length];
      const item = tick % items.length;
      const key = tick;
      tick += 1;
      setShown((current) => [...current, { key, slot, item }].slice(-MAX_VISIBLE));
    }, EVERY_MS);
    return () => window.clearInterval(timer);
    // The items only change with the language, and the timer reads them through `item` as an index.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  const visible = reduce ? [0, 4, 8, 11].map((slot, index) => ({ key: index, slot: ORDER[slot], item: index * 3 })) : shown;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <AnimatePresence>
        {visible.map(({ key, slot, item }) => {
          const place = SLOTS[slot];
          const content = items[item];
          return (
            <motion.div
              key={key}
              className={cn("absolute", place.wide ? "hidden md:block" : "block")}
              style={{ left: `${place.x}%`, top: `${place.y}%` }}
              initial={reduce ? false : { opacity: 0, scale: 0.2 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.6 } }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
            >
              <span
                className={cn(
                  "inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs shadow-sm backdrop-blur-sm",
                  content.ai
                    ? "border-violet-400/40 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                    : "border-foreground/10 bg-card/70 text-muted-foreground",
                )}
              >
                <span className="relative flex size-2 shrink-0">
                  <span className={cn("absolute inset-0 rounded-full opacity-60 animate-ping [animation-iteration-count:2]", content.dot)} />
                  <span className={cn("relative size-2 rounded-full", content.dot)} />
                </span>
                {content.icon}
                {content.text}
              </span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
