"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, ArrowDown, ArrowUp, Minus, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { dateLocale } from "@/i18n/routing";
import type { AppTranslator } from "@/lib/i18nFormat";
import { formatDuration, type Comparison } from "@/lib/metrics/observabilityDashboard";
import { cn } from "@/lib/utils";
import type { LoadError } from "./useObservabilityData";

export const PANEL = "rounded-xl border border-border/60 bg-card/60 p-4 min-w-0";
export const SELECT = "h-8 rounded-lg border border-border/60 bg-background px-2.5 text-xs";

export function useObservabilityFormat() {
  const t = useTranslations("observability");
  const locale = dateLocale(useLocale());
  const duration = useCallback((ms: number | null | undefined) => formatDuration(ms, t as AppTranslator, locale), [t, locale]);
  const number = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);
  const day = useMemo(() => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }), [locale]);
  const month = useMemo(() => new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }), [locale]);
  const stamp = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }),
    [locale],
  );
  return {
    t,
    locale,
    duration,
    number: (n: number) => number.format(n),
    day: (iso: string) => day.format(new Date(iso)),
    month: (iso: string) => month.format(new Date(iso)),
    stamp: (iso: string) => stamp.format(new Date(iso)),
  };
}

export function PanelTitle({ icon, title, info, aside }: { icon?: ReactNode; title: string; info?: string; aside?: ReactNode }) {
  const t = useTranslations("observability");
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="text-sm font-semibold">{title}</h3>
        {info && <InfoBubble text={info} label={t("aboutMetric", { metric: title })} />}
      </div>
      {aside}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-xs text-muted-foreground">{children}</p>;
}

export function LoadFailure({ error, message, onRetry, filtered = false }: { error: LoadError; message?: string; onRetry: () => void; filtered?: boolean }) {
  const t = useTranslations("observability");
  const tf = useTranslations("feedback");
  const rejected = filtered && error.status === 400 ? error.detail : null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs" data-testid="observability-error">
      <AlertCircle size={16} className="shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{rejected ? t("filterRejected") : (message ?? t("loadError"))}</p>
        {rejected && <p className="mt-0.5 text-muted-foreground">{rejected}</p>}
        {error.requestId && <p className="mt-0.5 font-mono break-all text-muted-foreground">{tf("requestId", { id: error.requestId })}</p>}
      </div>
      <Button variant="outline" size="sm" onClick={onRetry} className="text-xs">
        <RotateCw aria-hidden />
        {tf("retry")}
      </Button>
    </div>
  );
}

export function DeliverySkeleton() {
  const t = useTranslations("observability");
  return (
    <div role="status" aria-label={t("loading")} className="flex flex-col gap-4" data-testid="observability-skeleton">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}

export function TableSkeleton() {
  const t = useTranslations("observability");
  return (
    <div role="status" aria-label={t("loading")} className="flex flex-col gap-2" data-testid="observability-table-skeleton">
      {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-8 rounded-md" />)}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode; testId?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border/60 bg-background/60 p-0.5 text-xs">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          data-testid={option.testId}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-md px-2.5 py-1 font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === option.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ComparisonBadge({ comparison }: { comparison: Comparison | null }) {
  const t = useTranslations("observability");
  if (!comparison) return <span className="text-xs text-muted-foreground">{t("noComparison")}</span>;
  const Icon = comparison.direction === "up" ? ArrowUp : comparison.direction === "down" ? ArrowDown : Minus;
  const text =
    comparison.direction === "flat"
      ? t("comparisonFlat")
      : comparison.percent === null
        ? t("comparisonNew")
        : t("comparisonChange", { value: `${comparison.percent > 0 ? "+" : ""}${comparison.percent}%` });
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        comparison.tone === "good" && "text-emerald-600 dark:text-emerald-400",
        comparison.tone === "bad" && "text-red-600 dark:text-red-400",
        comparison.tone === "neutral" && "text-muted-foreground",
      )}
    >
      <Icon size={12} aria-hidden />
      {text}
    </span>
  );
}

export function TicketLink({
  taskId,
  ticketKey,
  title,
  onOpen,
}: {
  taskId: string;
  ticketKey?: string | null;
  title: string;
  onOpen: (taskId: string) => void;
}) {
  const t = useTranslations("observability");
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(taskId);
      }}
      aria-label={t("openTicket", { ticket: ticketKey ? `${ticketKey} ${title}` : title })}
      className="max-w-full cursor-pointer rounded text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {ticketKey && <span className="mr-1.5 font-mono text-muted-foreground">{ticketKey}</span>}
      {title}
    </button>
  );
}
