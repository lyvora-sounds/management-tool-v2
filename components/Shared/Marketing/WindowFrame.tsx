import { cn } from "@/lib/utils";
import { KikiLogo } from "@/components/Shared/KikiLogo/KikiLogo";

/** The chrome of an app window (three dots and a title) around a drawn piece of the product. */
export function WindowFrame({ title = "Kiki", className, children }: { title?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-foreground/10 bg-card/60 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.3)] dark:shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] backdrop-blur-xl sm:rounded-3xl", className)}>
      <div className="flex items-center gap-2 border-b border-foreground/10 px-4 py-3">
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="ml-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <KikiLogo size={12} />
          {title}
        </span>
      </div>
      {children}
    </div>
  );
}
