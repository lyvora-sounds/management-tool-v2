"use client";

import { useTranslations } from "next-intl";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { ThreeDMarquee } from "@/components/Shared/Marketing/ThreeDMarquee";
import { Reveal } from "@/components/Shared/Reveal/Reveal";
import { marqueeColumns } from "./MarqueeTiles";

export function CTASection() {
  const t = useTranslations("home");

  return (
    <Reveal position="scale" className="px-4 pb-28 pt-8 sm:px-8">
      <div className="mk-border-beam relative isolate mx-auto flex max-w-5xl flex-col items-center gap-6 overflow-hidden rounded-[2rem] border border-foreground/10 bg-card/50 px-6 py-28 text-center">
        {/* The product, drawn and tilted, sliding by behind the words. */}
        <ThreeDMarquee
          columns={marqueeColumns()}
          className="absolute left-1/2 top-1/2 -z-20 h-[240%] w-[150%] -translate-x-1/2 -translate-y-1/2 opacity-60"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_65%_70%_at_50%_50%,color-mix(in_oklab,var(--background)_94%,transparent)_30%,transparent_100%)]"
        />
        <h2 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
          {t("ctaHeading")}{" "}
          <span className="bg-gradient-to-r from-violet-600 to-pink-600 bg-clip-text text-transparent dark:from-violet-400 dark:to-pink-400">
            {t("ctaToday")}
          </span>
        </h2>
        <p className="max-w-md text-lg text-muted-foreground">{t("ctaSubtitle")}</p>
        <CtaLink href="/sign-up">{t("ctaButton")}</CtaLink>
      </div>
    </Reveal>
  );
}
