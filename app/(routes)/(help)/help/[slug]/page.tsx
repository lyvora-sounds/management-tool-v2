import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { guideText, HELP_GUIDES, HELP_LOCALES, HELP_IMAGES, isHelpSlug, neighbours } from "@/lib/help";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return HELP_GUIDES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isHelpSlug(slug)) return {};
  const t = await getTranslations("help");
  return { title: guideText(t, `guides.${slug}.title`), description: guideText(t, `guides.${slug}.summary`) };
}

export default async function HelpGuide({ params }: Props) {
  const { slug } = await params;
  if (!isHelpSlug(slug)) notFound();
  const t = await getTranslations("help");
  const locale = await getLocale();
  const guide = HELP_GUIDES.find((g) => g.slug === slug)!;
  const { previous, next } = neighbours(slug);
  const steps = Array.from({ length: guide.steps }, (_, i) => i + 1);

  return (
    <article className="flex max-w-3xl flex-col gap-8">
      <header>
        <h1 className="text-2xl font-semibold">{guideText(t, `guides.${slug}.title`)}</h1>
        <p className="mt-1 text-muted-foreground">{guideText(t, `guides.${slug}.summary`)}</p>
      </header>

      <section aria-label={t("watch")} className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">{t("watch")}</h2>
        <video controls preload="metadata" poster={`/help/video/${slug}.jpg`} className="w-full rounded-xl border bg-muted" data-testid="help-video">
          <source src={`/help/video/${slug}.mp4`} type="video/mp4" />
          {HELP_LOCALES.map(({ code, label }) => (
            <track key={code} kind="captions" src={`/help/video/${slug}.${code}.vtt`} srcLang={code} label={label} default={code === locale} />
          ))}
        </video>
        <p className="text-xs text-muted-foreground">{t("videoHint")}</p>
      </section>

      <nav aria-label={t("onThisPage")} className="rounded-xl border bg-card p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("onThisPage")}</p>
        <ol className="flex flex-col gap-1 text-sm">
          {steps.map((n) => (
            <li key={n}>
              <a href={`#step-${n}`} className="text-muted-foreground hover:text-foreground hover:underline">
                {n}. {guideText(t, `guides.${slug}.steps.${n}.title`)}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <ol className="flex flex-col gap-10">
        {steps.map((n) => {
          const title = guideText(t, `guides.${slug}.steps.${n}.title`);
          const image = HELP_IMAGES[`${slug}:${n}`];
          return (
            <li key={n} id={`step-${n}`} className="flex scroll-mt-20 gap-4">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {n}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <h2 className="text-lg font-semibold">
                  <span className="sr-only">{t("step", { n })}: </span>
                  {title}
                </h2>
                <p className="leading-relaxed text-foreground/90">{guideText(t, `guides.${slug}.steps.${n}.body`)}</p>
                {image && (
                  <Image
                    src={image.src}
                    width={image.width}
                    height={image.height}
                    alt={t("imageAlt", { n, title })}
                    className="rounded-xl border"
                    sizes="(min-width: 768px) 48rem, 100vw"
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <footer className="flex items-center justify-between gap-4 border-t pt-6 text-sm">
        {previous ? (
          <Link href={`/help/${previous}`} className="inline-flex items-center gap-2 hover:underline">
            <ArrowLeft size={14} aria-hidden />
            <span>
              <span className="block text-xs text-muted-foreground">{t("prev")}</span>
              {guideText(t, `guides.${previous}.title`)}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/help/${next}`} className="inline-flex items-center gap-2 text-right hover:underline">
            <span>
              <span className="block text-xs text-muted-foreground">{t("next")}</span>
              {guideText(t, `guides.${next}.title`)}
            </span>
            <ArrowRight size={14} aria-hidden />
          </Link>
        )}
      </footer>
    </article>
  );
}
