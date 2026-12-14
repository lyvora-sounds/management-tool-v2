"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CostSavingsDiagram } from "./infra-diagrams/CostSavingsDiagram";
import { PerformanceDiagram } from "./infra-diagrams/PerformanceDiagram";
import { SecurityDiagram } from "./infra-diagrams/SecurityDiagram";
import { SystemMapDiagram } from "./infra-diagrams/SystemMapDiagram";

function DiagramCard({
  eyebrow,
  title,
  body,
  bullets,
  children,
}: {
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="grid gap-0 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col justify-center gap-3 border-b border-border p-5 lg:border-b-0 lg:border-r lg:p-6">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {eyebrow}
          </div>
          <h3 className="text-xl font-semibold tracking-tight text-foreground">
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
          <ul className="mt-1 space-y-2">
            {bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex gap-2 text-sm text-foreground/90"
              >
                <span
                  aria-hidden
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/70"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-muted/25 p-3 sm:p-4 lg:p-5">{children}</div>
      </div>
    </section>
  );
}

export function InfrastructureDesign() {
  const t = useTranslations("infrastructureDesign");

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {t("hero.eyebrow")}
        </div>
        <h2 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("hero.title")}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("hero.body")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["lean", "fast", "secure"] as const).map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground"
            >
              {t(`hero.chips.${chip}`)}
            </span>
          ))}
        </div>
      </header>

      <DiagramCard
        eyebrow={t("system.eyebrow")}
        title={t("system.title")}
        body={t("system.body")}
        bullets={[
          t("system.bullets.edge"),
          t("system.bullets.api"),
          t("system.bullets.data"),
        ]}
      >
        <SystemMapDiagram title={t("system.title")} />
      </DiagramCard>

      <DiagramCard
        eyebrow={t("cost.eyebrow")}
        title={t("cost.title")}
        body={t("cost.body")}
        bullets={[
          t("cost.bullets.scaleZero"),
          t("cost.bullets.cap"),
          t("cost.bullets.r2"),
        ]}
      >
        <CostSavingsDiagram title={t("cost.title")} />
      </DiagramCard>

      <DiagramCard
        eyebrow={t("performance.eyebrow")}
        title={t("performance.title")}
        body={t("performance.body")}
        bullets={[
          t("performance.bullets.cdn"),
          t("performance.bullets.cpu"),
          t("performance.bullets.pool"),
        ]}
      >
        <PerformanceDiagram title={t("performance.title")} />
      </DiagramCard>

      <DiagramCard
        eyebrow={t("security.eyebrow")}
        title={t("security.title")}
        body={t("security.body")}
        bullets={[
          t("security.bullets.identity"),
          t("security.bullets.secrets"),
          t("security.bullets.isolation"),
        ]}
      >
        <SecurityDiagram title={t("security.title")} />
      </DiagramCard>

      <p className="px-1 text-xs text-muted-foreground">{t("footnote")}</p>
    </div>
  );
}
