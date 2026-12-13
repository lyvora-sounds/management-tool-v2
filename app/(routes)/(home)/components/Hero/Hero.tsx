"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { TextAnimate } from "@/components/ui/text-animate";
import { CtaLink } from "@/components/Shared/Marketing/CtaLink";
import { HeroPreview } from "./HeroPreview";

export function Hero() {
  const t = useTranslations("home");
  const tNav = useTranslations("nav");

  return (
    <section
      className="relative flex flex-col items-center px-4 pb-24 pt-36 text-center sm:pt-44"
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--mx", `${event.clientX - box.left}px`);
        event.currentTarget.style.setProperty("--my", `${event.clientY - box.top}px`);
      }}
    >
      {/* A soft light that follows the pointer across the hero. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 [background:radial-gradient(520px_circle_at_var(--mx,50%)_var(--my,30%),rgb(139_92_246/0.14),transparent_70%)]"
      />
      <Link
        href="/functions"
        className="group/badge mb-8 inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-foreground/5 py-1.5 pl-2.5 pr-3 text-sm text-muted-foreground backdrop-blur transition-colors hover:border-violet-400/40 hover:text-foreground"
      >
        <Sparkles size={14} className="text-violet-600 dark:text-violet-400" aria-hidden />
        {t("heroBadge")}
        <ArrowRight size={13} aria-hidden className="transition-transform group-hover/badge:translate-x-0.5" />
      </Link>

      <h1 className="max-w-4xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
        <TextAnimate as="span" animation="blurInUp" className="block" once>
          {t("heroTitle1")}
        </TextAnimate>
        <span className="mt-1 block bg-gradient-to-r from-violet-600 via-pink-600 to-orange-500 dark:from-violet-400 dark:via-pink-400 dark:to-orange-300 bg-clip-text pb-2 text-transparent">
          {t("heroTitle2")}
        </span>
      </h1>

      {/* Los trozos resaltados van marcados dentro de la propia traducción:
          cada idioma coloca el énfasis sobre las palabras que le tocan. */}
      <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground">
        {t.rich("heroDescription", {
          underline: (chunks) => (
            <span className="text-foreground underline decoration-orange-400/70 decoration-2 underline-offset-4">
              {chunks}
            </span>
          ),
          highlight: (chunks) => (
            <span className="rounded-md bg-violet-500/20 px-1.5 py-0.5 text-foreground">{chunks}</span>
          ),
        })}
      </p>

      <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
        <CtaLink href="/sign-up">{t("heroCta")}</CtaLink>
        <CtaLink href="/how-it-works" variant="glass" arrow={false}>
          {tNav("howItWorks")}
        </CtaLink>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{t("heroSubtext")}</p>

      <HeroPreview />
    </section>
  );
}
