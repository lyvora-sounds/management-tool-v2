"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * What a person sees when a page fails or is not there: what happened in one sentence, that their data is safe, and
 * the two things they can do (try again, go home). `reference` is the error digest, so a report can be traced.
 */
export function ErrorState({ kind = "error", reference, onRetry }: { kind?: "error" | "notFound"; reference?: string; onRetry?: () => void }) {
  const t = useTranslations("feedback");
  const notFound = kind === "notFound";
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center" data-testid="error-state">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
        <TriangleAlert size={22} aria-hidden />
      </span>
      <h1 className="text-lg font-semibold">{notFound ? t("notFoundTitle") : t("errorTitle")}</h1>
      <p className="text-sm text-muted-foreground">{notFound ? t("notFoundBody") : t("errorBody")}</p>
      {reference && <p className="font-mono text-xs text-muted-foreground">{t("errorReference", { id: reference })}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {onRetry && (
          <Button type="button" onClick={onRetry}>
            {t("retry")}
          </Button>
        )}
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          {t("goDashboard")}
        </Link>
      </div>
    </div>
  );
}
