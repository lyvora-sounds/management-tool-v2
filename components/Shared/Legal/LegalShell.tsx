import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/components/Shared/HomeFooter/HomeFooter";
import { HomeNavbar } from "@/components/Shared/HomeNavbar/HomeNavbar";
import { LegalToc } from "./LegalToc";

/**
 * The frame of the legal pages: the public navigation, a header with the title and the date, a table of contents that
 * follows you down the page, and the text in a quiet panel. The text itself is each page's own.
 */
export async function LegalShell({
  title,
  updated,
  aside,
  children,
}: {
  title: string;
  updated: string;
  /** Something to put beside the title (the cookie page's button to open its settings). */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = await getTranslations("landing");

  return (
    <div className="flex min-h-screen flex-col">
      <HomeNavbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-32 sm:px-8">
        <header className="mb-12 flex flex-wrap items-end justify-between gap-6 border-b border-foreground/10 pb-10">
          <div>
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-medium uppercase tracking-widest text-violet-700 dark:text-violet-300">
              <span className="size-1.5 rounded-full bg-violet-500" aria-hidden />
              {t("legalEyebrow")}
            </span>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
            <p className="mt-3 text-sm text-muted-foreground">{updated}</p>
          </div>
          {aside}
        </header>

        <div className="grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-28">
              <LegalToc />
            </div>
          </aside>
          <article data-legal-body className="min-w-0 max-w-3xl [&_h2]:scroll-mt-28">
            {children}
          </article>
        </div>
      </main>
      <HomeFooter />
    </div>
  );
}
