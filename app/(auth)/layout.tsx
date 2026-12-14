import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AmbientTickets } from "@/components/Shared/Marketing/AmbientTickets";
import { KikiWordmark } from "@/components/Shared/KikiLogo/KikiWordmark";
import { LanguageSwitcher } from "@/components/Shared/LanguageSwitcher";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = await getTranslations("auth");
  const tl = await getTranslations("landing");
  const features = [t("f1"), t("f2"), t("f3"), t("f4")];

  return (
    <div className="min-h-screen flex">
      {/* Left panel: always night, like the public site's dark theme. Tickets and notifications come in behind the words. */}
      <div className="dark relative hidden overflow-hidden bg-zinc-950 p-12 text-white lg:flex lg:w-1/2 flex-col justify-between">
        <div aria-hidden className="mk-grid pointer-events-none absolute inset-0 opacity-70" />
        <AmbientTickets />

        <Link href="/" aria-label="Kiki" className="relative z-10 w-fit">
          <KikiWordmark height={34} />
        </Link>

        <div className="relative z-10 flex flex-col gap-6">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            {t("badge")}
          </div>

          <h1 className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
            {t("title1")}
            <span className="block text-white/55">{t("title2")}</span>
          </h1>

          <p className="max-w-sm text-base leading-relaxed text-white/55">{t("description")}</p>

          <ul className="mt-2 flex flex-col gap-3">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-3 text-sm text-white/70">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-violet-400/40 bg-violet-500/15">
                  <svg width="9" height="9" viewBox="0 0 8 8" fill="none" aria-hidden>
                    <path d="M1.5 4L3.5 6L6.5 2" stroke="#c4b5fd" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-white/35">
          &copy; {new Date().getFullYear()} Kiki · {t("rights")}
        </p>
      </div>

      {/* Right panel: the Clerk form. */}
      <div className="relative flex flex-1 flex-col items-center justify-center bg-background p-6">
        <div aria-hidden className="mk-grid pointer-events-none absolute inset-x-0 top-0 h-80 opacity-60" />
        <div className="absolute left-6 right-6 top-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3.5 py-1.5 text-sm text-muted-foreground backdrop-blur transition-colors hover:text-foreground"
          >
            <ArrowLeft size={14} aria-hidden />
            {tl("backToHome")}
          </Link>
          <LanguageSwitcher />
        </div>

        {/* Mobile logo */}
        <Link href="/" aria-label="Kiki" className="relative mb-8 lg:hidden">
          <KikiWordmark height={30} />
        </Link>

        <div className="relative w-full flex justify-center">{children}</div>
      </div>
    </div>
  );
}
