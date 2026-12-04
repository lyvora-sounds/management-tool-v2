import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { guideText, HELP_GUIDES } from "@/lib/help";
import { LanguageSwitcher } from "@/components/Shared/LanguageSwitcher/LanguageSwitcher";

export default async function HelpLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("help");
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link href="/help" className="text-sm font-semibold">
            Kiki <span className="font-normal text-muted-foreground">· {t("title")}</span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher />
            <Link href="/dashboard" className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium hover:bg-muted">
              <ArrowLeft size={13} aria-hidden />
              {t("backToApp")}
            </Link>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-[14rem_1fr]">
        <nav aria-label={t("allGuides")} className="hidden md:block">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("allGuides")}</p>
          <ul role="list" className="flex flex-col gap-0.5">
            {HELP_GUIDES.map((guide) => (
              <li key={guide.slug}>
                <Link href={`/help/${guide.slug}`} className="block rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                  {guideText(t, `guides.${guide.slug}.title`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
