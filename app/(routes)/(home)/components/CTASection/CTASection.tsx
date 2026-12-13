"use client";

import { useTranslations } from "next-intl";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { Reveal } from "@/components/Shared/Reveal/Reveal";

export function CTASection() {
  const t = useTranslations("home");

  return (
    <Reveal position="bottom" className="px-4 pb-28 pt-8 sm:px-8">
      <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-6 overflow-hidden rounded-[2rem] border border-foreground/10 bg-card/50 px-6 py-20 text-center backdrop-blur-xl">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -left-20 -top-24 size-96 rounded-full bg-violet-600/35 blur-[100px]" />
          <div className="absolute -bottom-28 -right-16 size-96 rounded-full bg-sky-500/25 blur-[100px]" />
          <div className="absolute inset-0 mk-grid opacity-70" />
        </div>
        <h2 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
          {t("ctaHeading")}{" "}
          <span className="bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
            {t("ctaToday")}
          </span>
        </h2>
        <p className="max-w-md text-lg text-muted-foreground">{t("ctaSubtitle")}</p>
        <CtaLink href="/sign-up">{t("ctaButton")}</CtaLink>
      </div>
    </Reveal>
  );
}
