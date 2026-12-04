import { PriorityMark } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskPriority/PriorityMark";
import { PRIORITIES, type Priority } from "@/app/(routes)/(dashboard)/board/[boardId]/components/TaskPriority/TaskPriority.constants";
import { cn } from "@/lib/utils";

const NONE_COLOR = "#94a3b8";

/** The priority as one thing everywhere: the four-bar mark (as many bars as the level, so it does not rely on color) and, where there is room, its name in the normal text color. */
export function priorityOf(value: string | null | undefined): { value: Priority | "none"; color: string } {
  const key = value?.toLowerCase()
  const found = PRIORITIES.find((p) => p.value === key)
  return found ? { value: found.value, color: found.color } : { value: "none", color: NONE_COLOR }
}

export function PriorityBadge({
  priority,
  label,
  showLabel = true,
  className,
}: {
  priority: string | null | undefined;
  /** The translated name, also the accessible name of the mark. */
  label: string;
  showLabel?: boolean;
  className?: string;
}) {
  const meta = priorityOf(priority);
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-foreground", className)}>
      <PriorityMark priority={meta} label={label} className="text-foreground" />
      {showLabel && <span>{label}</span>}
    </span>
  );
}
