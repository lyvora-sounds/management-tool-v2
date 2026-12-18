"use client";

import { useCallback, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type FieldGroupKey = "placement" | "details" | "people";

const STORAGE_KEY = "kiki:ticket-field-groups";

/** The groups the person closed, as they left them (open is the default, so nothing is ever hidden unasked). */
function readClosed(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

/** Which of the ticket's property groups are open; each remembers its state on this device. */
export function useFieldGroups() {
  const [closed, setClosed] = useState<Record<string, boolean>>(readClosed);

  const persist = (next: Record<string, boolean>) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage may be blocked: the state still works for this visit.
    }
  };

  const toggle = useCallback((key: FieldGroupKey) => {
    setClosed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      persist(next);
      return next;
    });
  }, []);

  /** Opens every group so a shortcut or the "Add property" menu can reach a control inside one that was closed. */
  const openAll = useCallback(() => {
    setClosed((prev) => {
      if (!Object.values(prev).some(Boolean)) return prev;
      persist({});
      return {};
    });
  }, []);

  const isOpen = (key: FieldGroupKey) => !closed[key];
  return { isOpen, toggle, openAll };
}

/** The heading of a property group: a button that opens and closes it. */
export function FieldGroupToggle({
  id,
  label,
  open,
  onToggle,
}: {
  id: string;
  label: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      id={id}
      aria-expanded={open}
      onClick={onToggle}
      className="inline-flex cursor-pointer items-center gap-1 rounded-sm text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:text-foreground"
    >
      <ChevronDown size={12} aria-hidden className={cn("transition-transform", !open && "-rotate-90")} />
      {label}
    </button>
  );
}
