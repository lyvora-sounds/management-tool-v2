"use client";

import { motion } from "motion/react";
import { Brain, MessageSquare, Plug, Sparkles, Undo2, Wand } from "lucide-react";
import { useTranslations } from "next-intl";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { SectionHeading } from "@/components/Shared/Marketing/SectionHeading";
import { WindowFrame } from "@/components/Shared/Marketing/WindowFrame";
import { Reveal } from "@/components/Shared/Reveal/Reveal";

const POINTS = [
  { key: "kikiP1", Icon: Brain },
  { key: "kikiP2", Icon: Wand },
  { key: "kikiP3", Icon: MessageSquare },
  { key: "kikiP4", Icon: Plug },
] as const;
const SUBTASKS = ["sub1", "sub2", "sub3"] as const;

/** Kiki, the AI: what it does on the left, a comment thread on the right where it answers and can be undone. */
export function KikiSection() {
  const t = useTranslations("landing");
  const tHome = useTranslations("home");
  const tDemo = useTranslations("bentoDemo");

  return (
    <Reveal position="bottom" className="mx-auto max-w-6xl px-4 py-24 sm:px-8">
      <div className="grid items-center gap-14 lg:grid-cols-[1fr_1.05fr]">
        <div className="flex flex-col gap-10">
          <SectionHeading align="left" eyebrow={t("kikiEyebrow")} title={t("kikiHeading")} subtitle={t("kikiSubtitle")} />
          <ul className="grid gap-6 sm:grid-cols-2">
            {POINTS.map(({ key, Icon }) => (
              <li key={key} className="flex gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300">
                  <Icon size={16} aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{t(`${key}T`)}</span>
                  <span className="text-sm leading-relaxed text-muted-foreground">{t(`${key}D`)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div>
            <CtaLink href="/sign-up">{tHome("heroCta")}</CtaLink>
          </div>
        </div>

        <div className="relative">
          <div aria-hidden className="pointer-events-none absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-br from-violet-500/25 via-pink-500/10 to-transparent blur-3xl" />
          <WindowFrame title={tDemo("task1")} className="mk-border-beam">
            <div className="space-y-4 p-4 sm:p-6">
              <div className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white">{t("kikiMockName")[0]}</span>
                <div className="rounded-2xl rounded-tl-sm border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm">
                  <span className="font-medium text-violet-700 dark:text-violet-300">{t("kikiMockAsk").split(" ")[0]}</span> {t("kikiMockAsk").split(" ").slice(1).join(" ")}
                </div>
              </div>

              <motion.div
                className="flex gap-3"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ delay: 0.5, duration: 0.5, ease: "easeOut" }}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-pink-500 text-white">
                  <Sparkles size={15} aria-hidden />
                </span>
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-violet-400/30 bg-violet-500/10 px-4 py-3 text-sm">
                  <p>{t("kikiMockReply")}</p>
                  <ul className="mt-3 space-y-1.5">
                    {SUBTASKS.map((key, index) => (
                      <motion.li
                        key={key}
                        className="flex items-center gap-2 rounded-lg border border-foreground/10 bg-background/60 px-3 py-2 text-xs"
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, margin: "-80px" }}
                        transition={{ delay: 1 + index * 0.35, duration: 0.4, ease: "easeOut" }}
                      >
                        <span className="size-3.5 shrink-0 rounded border border-foreground/30" />
                        {tDemo(key)}
                      </motion.li>
                    ))}
                  </ul>
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1 text-xs text-muted-foreground">
                    <Undo2 size={12} aria-hidden />
                    {t("kikiMockUndo")}
                  </span>
                </div>
              </motion.div>
            </div>
          </WindowFrame>
        </div>
      </div>
    </Reveal>
  );
}
