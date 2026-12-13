"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, ChartGantt, Columns3, LayoutList } from "lucide-react";
import { useTranslations } from "next-intl";
import { SectionHeading } from "@/components/Shared/Marketing/SectionHeading";
import { WindowFrame } from "@/components/Shared/Marketing/WindowFrame";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { cn } from "@/lib/utils";
import { BoardMock, CalendarMock, ListMock, RoadmapMock } from "./ShowcaseMocks";

const TABS = [
  { id: "Board", Icon: Columns3, Mock: BoardMock },
  { id: "List", Icon: LayoutList, Mock: ListMock },
  { id: "Calendar", Icon: CalendarDays, Mock: CalendarMock },
  { id: "Roadmap", Icon: ChartGantt, Mock: RoadmapMock },
] as const;

/** Four ways to look at the same work, one drawn pane each, picked with tabs (arrow keys move between them). */
export function ShowcaseSection() {
  const t = useTranslations("landing");
  const [active, setActive] = useState<(typeof TABS)[number]["id"]>("Board");
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const current = TABS.find((tab) => tab.id === active) ?? TABS[0];

  const move = (from: number, step: number) => {
    const next = TABS[(from + step + TABS.length) % TABS.length];
    setActive(next.id);
    refs.current[next.id]?.focus();
  };

  return (
    <Reveal position="bottom" className="mx-auto max-w-5xl px-4 py-24 sm:px-8">
      <SectionHeading eyebrow={t("showcaseEyebrow")} title={t("showcaseHeading")} subtitle={t("showcaseSubtitle")} />

      <div role="tablist" aria-label={t("showcaseHeading")} className="mx-auto mt-10 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-foreground/10 bg-foreground/5 p-1 backdrop-blur">
        {TABS.map(({ id, Icon }, index) => (
          <button
            key={id}
            ref={(node) => {
              refs.current[id] = node;
            }}
            type="button"
            role="tab"
            id={`showcase-tab-${id}`}
            aria-selected={active === id}
            aria-controls="showcase-panel"
            tabIndex={active === id ? 0 : -1}
            onClick={() => setActive(id)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") move(index, 1);
              if (event.key === "ArrowLeft") move(index, -1);
            }}
            className={cn(
              "relative inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-violet-400/60",
              active === id ? "text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active === id && <motion.span layoutId="showcase-pill" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: "spring", bounce: 0.2, duration: 0.5 }} />}
            <Icon size={15} className="relative" aria-hidden />
            <span className="relative">{t(`tab${id}`)}</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">{t(`tab${current.id}Desc`)}</p>

      <div className="relative mt-8">
        <div aria-hidden className="pointer-events-none absolute -inset-x-6 -bottom-8 top-8 -z-10 rounded-[3rem] bg-gradient-to-b from-violet-500/20 to-sky-500/5 blur-3xl" />
        <WindowFrame>
          <div id="showcase-panel" role="tabpanel" aria-labelledby={`showcase-tab-${active}`} className="h-[21rem] sm:h-[22rem]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                className="h-full"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
                <current.Mock />
              </motion.div>
            </AnimatePresence>
          </div>
        </WindowFrame>
      </div>
    </Reveal>
  );
}
