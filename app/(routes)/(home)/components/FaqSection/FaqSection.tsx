"use client";

import { LifeBuoy } from "lucide-react";
import { useTranslations } from "next-intl";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { SectionHeading } from "@/components/Shared/Marketing/SectionHeading";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { FaqList } from "../../how-it-works/components/FaqList";

/** The frequently asked questions: the heading and a way to more help stay in view on the left while the groups scroll. */
export function FaqSection() {
  const t = useTranslations("howItWorks");
  const tl = useTranslations("landing");

  return (
    <Reveal position="bottom" className="mx-auto max-w-6xl px-4 py-24 sm:px-8">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading align="left" eyebrow={tl("faqEyebrow")} title={t("faqHeading")} subtitle={t("faqSubtitle")} />
          <div className="mt-8 flex max-w-sm flex-col items-start gap-3 rounded-2xl border border-foreground/10 bg-card/50 p-5">
            <span className="flex size-9 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/10 text-violet-700 dark:text-violet-300">
              <LifeBuoy size={17} aria-hidden />
            </span>
            <p className="font-semibold">{tl("faqStillTitle")}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{tl("faqStillText")}</p>
            <CtaLink href="/help" variant="glass" size="sm">
              {tl("faqStillCta")}
            </CtaLink>
          </div>
        </div>

        <FaqList
          groups={[
            { id: "start", label: tl("faqGroupStart"), items: ["price", "team", "languages"] },
            { id: "data", label: tl("faqGroupData"), items: ["data"] },
            { id: "ai", label: tl("faqGroupAi"), items: ["ai", "export"] },
          ]}
        />
      </div>
    </Reveal>
  );
}
