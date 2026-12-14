"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { PANEL, SectionLabel } from "../SectionLabel";
import { formatRelativeTime } from "@/lib/i18nFormat";
import { FormattedLogMessage } from "@/components/Shared/FormattedLogMessage";
import { ActivityReferences } from "@/components/Shared/ActivityReferences";
import { RecentActivityProps } from "./RecentActivity.types";
import { TYPE_ICON } from "./RecentActivity.constants";

export function RecentActivity({ logs }: RecentActivityProps) {
  const t = useTranslations();
  const locale = useLocale();

  return (
    <section className={PANEL}>
      <SectionLabel>{t("dashboard.recentActivity")}</SectionLabel>
      {logs.length === 0 && <p className="py-6 text-sm text-muted-foreground">{t("dashboard.noActivity")}</p>}
      <ul role="list" className="flex flex-col divide-y">
        {logs.map((log) => (
          <li key={log.id} className="flex items-start gap-3 py-3">
            <span
              aria-hidden="true"
              className="shrink-0 w-6 h-6 rounded-full bg-brand/10 flex items-center justify-center text-xs mt-0.5"
            >
              {TYPE_ICON[log.type] ?? "•"}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm leading-snug">
                <FormattedLogMessage message={log.message} />
              </p>
              <ActivityReferences
                boardId={log.board.id}
                message={log.message}
                references={log.references}
              />
              <div className="flex items-center gap-1.5 mt-0.5">
                <Link
                  href={`/board/${log.board.id}`}
                  className="inline-flex min-h-6 items-center rounded-sm py-0.5 text-xs text-muted-foreground hover:text-primary transition-colors truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {log.board.title}
                </Link>
              </div>
            </div>
            <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
              {formatRelativeTime(log.createdAt, t, locale)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
