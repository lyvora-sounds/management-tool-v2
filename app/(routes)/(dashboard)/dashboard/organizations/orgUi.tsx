"use client";

import type { ReactNode } from "react";
import { Crown, Shield, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** A fixed set of tints, picked by the name, so every organization keeps the same colour from one visit to the next. */
const TINTS = [
  "border-violet-400/30 bg-violet-500/15 text-violet-700 dark:text-violet-300",
  "border-sky-400/30 bg-sky-500/15 text-sky-700 dark:text-sky-300",
  "border-emerald-400/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  "border-amber-400/30 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "border-pink-400/30 bg-pink-500/15 text-pink-700 dark:text-pink-300",
  "border-orange-400/30 bg-orange-500/15 text-orange-700 dark:text-orange-300",
] as const;

function tintFor(seed: string) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

const initials = (value: string) =>
  value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase() || "?";

export function OrgAvatar({ name, size = "lg", tiny = false }: { name: string; size?: "lg" | "sm"; tiny?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center border font-bold tracking-tight",
        tintFor(name),
        size === "lg" ? "size-12 rounded-2xl text-base" : tiny ? "size-5 rounded-full text-[0.6rem]" : "size-9 rounded-full text-xs",
      )}
    >
      {initials(name)}
    </span>
  );
}

const ROLE: Record<string, { icon: typeof Crown; tone: string }> = {
  owner: { icon: Crown, tone: "border-amber-400/30 bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  admin: { icon: Shield, tone: "border-violet-400/30 bg-violet-500/10 text-violet-700 dark:text-violet-300" },
  member: { icon: User, tone: "border-foreground/10 bg-foreground/5 text-muted-foreground" },
};

export function RolePill({ role }: { role: string }) {
  const tCommon = useTranslations("common");
  const entry = ROLE[role] ?? ROLE.member;
  const Icon = entry.icon;
  const label = role === "owner" ? tCommon("owner") : role === "admin" ? tCommon("admin") : role === "member" ? tCommon("member") : role;
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium", entry.tone)}>
      <Icon size={12} aria-hidden />
      {label}
    </span>
  );
}

/** The tabs of an expanded organization. Every panel stays mounted so a half-filled form is not lost when you switch. */
export function OrgTabs<T extends string>({
  value,
  onChange,
  tabs,
}: {
  value: T;
  onChange: (value: T) => void;
  tabs: { id: T; label: string; icon: ReactNode; count?: number }[];
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 border-t px-4 pt-3 sm:px-5">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-t-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.icon}
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", active ? "bg-violet-500/15 text-violet-700 dark:text-violet-300" : "bg-foreground/5")}>{tab.count}</span>
            )}
            {active && <span aria-hidden className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-violet-500" />}
          </button>
        );
      })}
    </div>
  );
}
