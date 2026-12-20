"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { apiFetch } from "@/lib/apiClient";
import { cn } from "@/lib/utils";

type FollowState = { following: boolean; count: number };

/**
 * Follow the ticket: whoever can open the board may, and gets its comment notifications. Being @mentioned follows it too.
 * The button answers at once and goes back if the API refuses.
 */
export function TaskFollow({ taskId }: { taskId: string }) {
  return <TaskFollowBody key={taskId} taskId={taskId} />;
}

function TaskFollowBody({ taskId }: { taskId: string }) {
  const t = useTranslations("task");
  const [state, setState] = useState<FollowState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/tasks/${taskId}/follow`)
      .then(async (response) => (response.ok ? ((await response.json()) as FollowState) : null))
      .then((body) => {
        if (!cancelled) setState(body);
      })
      .catch(() => {
        if (!cancelled) setState(null);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  if (!state) return null;

  const toggle = async () => {
    if (busy) return;
    const previous = state;
    const next = { following: !previous.following, count: Math.max(0, previous.count + (previous.following ? -1 : 1)) };
    setState(next);
    setBusy(true);
    try {
      const response = await apiFetch(`/api/tasks/${taskId}/follow`, { method: next.following ? "PUT" : "DELETE" });
      if (!response.ok) throw new Error("follow");
      setState((await response.json()) as FollowState);
      toast.success(next.following ? t("followedToast") : t("unfollowedToast"));
    } catch {
      setState(previous);
      toast.error(t("followError"));
    } finally {
      setBusy(false);
    }
  };

  const label = state.following ? t("unfollowHint") : t("followHint");
  return (
    <Tooltip>
      <TooltipTrigger
        delay={200}
        render={
          <button
            type="button"
            onClick={toggle}
            aria-pressed={state.following}
            aria-label={label}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs transition-colors hover:bg-muted pointer-coarse:h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center pointer-coarse:px-3",
              state.following ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          />
        }
      >
        {state.following ? <BellRing size={13} aria-hidden /> : <Bell size={13} aria-hidden />}
        <span className="max-sm:hidden">{state.following ? t("following") : t("follow")}</span>
        {state.count > 0 && (
          <span className="tabular-nums" title={t("followers", { count: state.count })}>
            {state.count}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
