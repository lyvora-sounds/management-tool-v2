"use client";

import { Bell, CalendarDays, CheckCircle2, MessageSquare, Sparkles, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { CardStack } from "@/components/Shared/Marketing/CardStack";
import { cn } from "@/lib/utils";

const AVATARS = ["bg-violet-500", "bg-sky-500", "bg-pink-500"] as const;

function Surface({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex h-full flex-col justify-between rounded-3xl border border-foreground/10 bg-card p-5 text-left shadow-xl", className)}>{children}</div>;
}

/** The product, a card at a time: a ticket, Kiki at work, a notification, a due date and a comment. */
export function HeroStack() {
  const t = useTranslations("bentoDemo");
  const tl = useTranslations("landing");
  const tDays = useTranslations("weekdays");

  const cards = [
    {
      id: "ticket",
      content: (
        <Surface>
          <div>
            <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-300">{t("task1List")}</span>
            <h3 className="mt-3 text-lg font-semibold leading-snug">{t("task1")}</h3>
            <div className="mt-3 flex gap-1.5">
              <span className="rounded-full bg-pink-500 px-2.5 py-0.5 text-[11px] font-medium text-white">{t("labelDesign")}</span>
              <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-[11px] font-medium text-white">{t("labelDev")}</span>
            </div>
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-[11px] text-muted-foreground">
              <span>{t("subtasksProgress", { done: 2, total: 5 })}</span>
              <span className="flex -space-x-1.5">
                {AVATARS.map((color) => (
                  <span key={color} className={cn("size-5 rounded-full border-2 border-card", color)} />
                ))}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
              <div className="h-full w-2/5 rounded-full bg-violet-500" />
            </div>
          </div>
        </Surface>
      ),
    },
    {
      id: "kiki",
      content: (
        <Surface className="border-violet-400/40">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-violet-500 text-white">
              <Sparkles size={15} />
            </span>
            <span className="text-sm">
              <span className="block font-medium">{tl("previewKikiTitle")}</span>
              <span className="text-muted-foreground">{tl("previewKikiText")}</span>
            </span>
          </div>
          <ul className="space-y-1.5">
            {(["sub1", "sub2", "sub3"] as const).map((key) => (
              <li key={key} className="flex items-center gap-2 rounded-lg border border-foreground/10 bg-background/60 px-3 py-1.5 text-xs">
                <span className="size-3.5 rounded border border-foreground/30" />
                {t(key)}
              </li>
            ))}
          </ul>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1 text-xs text-muted-foreground">
            <Undo2 size={12} />
            {tl("kikiMockUndo")}
          </span>
        </Surface>
      ),
    },
    {
      id: "notification",
      content: (
        <Surface>
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
              <Bell size={16} />
            </span>
            <span className="text-sm font-medium">{t("notif1")}</span>
          </div>
          <div className="space-y-2">
            {(["notif2", "notif3", "notif5"] as const).map((key, index) => (
              <div key={key} className="flex items-center justify-between rounded-lg bg-foreground/[0.04] px-3 py-2 text-xs">
                <span>{t(key)}</span>
                <span className="text-muted-foreground">{t(index === 0 ? "time1min" : index === 1 ? "time3min" : "time5min")}</span>
              </div>
            ))}
          </div>
        </Surface>
      ),
    },
    {
      id: "due",
      content: (
        <Surface>
          <div className="flex items-center gap-2 text-sm font-medium">
            <CalendarDays size={16} className="text-violet-600 dark:text-violet-400" />
            {t("task4")}
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] text-muted-foreground">
            {(["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((day, index) => (
              <span key={day} className={cn("rounded-lg py-2", index === 4 ? "bg-violet-500 font-semibold text-white" : "bg-foreground/[0.05]")}>
                {tDays(day)}
              </span>
            ))}
          </div>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
            {t("task3")}
          </span>
        </Surface>
      ),
    },
    {
      id: "comment",
      content: (
        <Surface>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <MessageSquare size={14} />
            {t("notif2")}
          </div>
          <div className="flex gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white">{tl("kikiMockName")[0]}</span>
            <p className="rounded-2xl rounded-tl-sm border border-foreground/10 bg-foreground/[0.04] px-3.5 py-2.5 text-sm">
              <span className="font-medium text-violet-700 dark:text-violet-300">{tl("kikiMockAsk").split(" ")[0]}</span> {tl("kikiMockAsk").split(" ").slice(1).join(" ")}
            </p>
          </div>
        </Surface>
      ),
    },
  ];

  return <CardStack cards={cards} offset={18} scaleFactor={0.055} interval={4200} cardClassName="h-64 sm:h-[17rem]" label={tl("previewKikiTitle")} className="mx-auto w-full max-w-md" />;
}
