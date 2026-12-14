"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { GreetingProps } from "./Greeting.types";

function greetingKey(hour: number) {
  if (hour >= 6 && hour < 13) return "greetingMorning" as const;
  if (hour >= 13 && hour < 20) return "greetingAfternoon" as const;
  return "greetingEvening" as const;
}

/** The page's header: today's date as a small line, then the greeting large, then one line of context. */
export function Greeting({ name }: GreetingProps) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const [now, setNow] = useState<Date | null>(null);
  const displayName = name?.split(" ")[0] ?? t("greetingFallbackName");

  useEffect(() => {
    const timeout = setTimeout(() => setNow(new Date()), 0);
    return () => clearTimeout(timeout);
  }, []);

  const greeting = now ? t(greetingKey(now.getHours())) : t("greetingHello");
  const today = now ? new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(now) : "";

  return (
    <header className="flex flex-col gap-2">
      <span className="mb-1 inline-flex h-7 w-fit items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 text-xs font-medium uppercase tracking-widest text-violet-700 dark:text-violet-300">
        <span className="size-1.5 rounded-full bg-violet-400" aria-hidden />
        {today || " "}
      </span>
      <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
        {greeting}, <span className="text-violet-600 dark:text-violet-400">{displayName}</span>
      </h1>
      <p className="text-base text-muted-foreground">{t("greetingSubtitle")}</p>
    </header>
  );
}
