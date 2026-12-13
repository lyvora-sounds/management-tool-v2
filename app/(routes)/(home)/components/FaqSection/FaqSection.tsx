"use client";

import { useTranslations } from "next-intl";
import { SectionHeading } from "@/components/Shared/Marketing/SectionHeading";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { FaqList } from "../../how-it-works/components/FaqList";

export function FaqSection() {
  const t = useTranslations("howItWorks");
  const tl = useTranslations("landing");

  return (
    <Reveal position="bottom" className="mx-auto max-w-3xl px-4 py-24 sm:px-8">
      <SectionHeading eyebrow={tl("faqEyebrow")} title={t("faqHeading")} subtitle={t("faqSubtitle")} className="mb-10" />
      <FaqList />
    </Reveal>
  );
}
