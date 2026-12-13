import { cn } from "@/lib/utils";

/** The opening of a public section: a small violet label, the heading and an optional line under it. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", align === "center" ? "items-center text-center" : "items-start text-left", className)}>
      {eyebrow && (
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-medium uppercase tracking-widest text-violet-700 dark:text-violet-300">
          <span className="size-1.5 rounded-full bg-violet-400" aria-hidden />
          {eyebrow}
        </span>
      )}
      <h2 className="max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{title}</h2>
      {subtitle && <p className="max-w-2xl text-lg text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
