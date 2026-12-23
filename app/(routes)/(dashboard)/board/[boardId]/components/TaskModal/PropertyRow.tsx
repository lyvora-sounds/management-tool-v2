import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";
import { ClaudeLogo } from "@/components/Shared/ClaudeLogo";
import { isClaudeBot } from "@/lib/claudeAgent";
import { cn } from "@/lib/utils";

/** How the control of a property looks in its row: plain text until it is pointed at, like the rest of the list. */
export const PROPERTY_VALUE =
  "h-8 w-full min-w-0 justify-start gap-2 rounded-md border-0 bg-transparent px-2 text-sm font-normal text-foreground shadow-none hover:bg-muted aria-expanded:bg-muted dark:bg-transparent dark:hover:bg-muted pointer-coarse:h-11";

/** One property of the ticket: its name on the left, its value on the right. */
export function PropertyRow({
  k,
  icon: Icon,
  label,
  children,
  onRemove,
  removeLabel,
  hint,
}: {
  k: string;
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  /** Takes the property off the ticket (clears its value) and puts it back in the "Add property" menu. */
  onRemove?: () => void;
  removeLabel?: string;
  /** What the shortcut for this property does, shown as the hover title of its control (e.g. "Priority (P)"). */
  hint?: string;
}) {
  return (
    <div data-prop={k} title={hint} className="group/prop grid min-h-8 grid-cols-[7.25rem_minmax(0,1fr)] items-start gap-x-1">
      <span className="flex h-8 min-w-0 items-center gap-2 text-sm text-muted-foreground pointer-coarse:h-11">
        <Icon size={14} className="shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </span>
      <div className="flex min-w-0 items-center">
        <div className="min-w-0 flex-1">{children}</div>
        {onRemove && (
          <button
            type="button"
            data-remove-property
            onClick={onRemove}
            aria-label={removeLabel}
            title={removeLabel}
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover/prop:opacity-100 pointer-coarse:size-11 pointer-coarse:opacity-100"
          >
            <X size={13} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

type Person = { id: string; name: string | null; email: string };

const initials = (person: Person) =>
  (person.name ?? person.email)
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, person.name ? 2 : 1)
    .toUpperCase();

/** The people of a property: their mark and name, or what to read when there is nobody. */
export function PeopleValue({ people, empty }: { people: Person[]; empty: string }) {
  if (people.length === 0) return <span className="truncate text-muted-foreground">{empty}</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="flex shrink-0 -space-x-1.5" aria-hidden>
        {people.slice(0, 3).map((person) => (
          <span
            key={person.id}
            className={cn(
              "grid size-5 place-items-center rounded-full text-[10px] font-semibold ring-1 ring-popover",
              isClaudeBot(person) ? "bg-[#D97757] text-white" : "bg-primary text-primary-foreground",
            )}
          >
            {isClaudeBot(person) ? <ClaudeLogo size={12} /> : initials(person)}
          </span>
        ))}
      </span>
      <span className="truncate">{people.map((person) => person.name ?? person.email).join(", ")}</span>
    </span>
  );
}
