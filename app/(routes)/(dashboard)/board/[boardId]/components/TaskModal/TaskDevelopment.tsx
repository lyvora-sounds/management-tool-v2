"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, ExternalLink, GitBranch } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { apiFetch } from "@/lib/apiClient";
import { copyToClipboard } from "@/lib/copyText";

type Development = {
  connected: boolean;
  ticketKey: string;
  command: string | null;
  branches: { name: string; url: string }[];
};

export function TaskDevelopment({ taskId }: { taskId: string }) {
  return <TaskDevelopmentBody key={taskId} taskId={taskId} />;
}

/**
 * The branch of the ticket, in its header: one button that opens a small menu with the command to create the
 * branch, the branches already linked to it and, until a repository is connected, where to connect one.
 */
function TaskDevelopmentBody({ taskId }: { taskId: string }) {
  const t = useTranslations("task");
  const [data, setData] = useState<Development | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/api/tasks/${taskId}/development`)
      .then(async (response) => (response.ok ? response.json() : null))
      .then((body: Development | null) => {
        if (!cancelled) setData(body);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  if (!data) return null;

  // The command is `git checkout -b <branch> origin/<base>`: the name is what people paste into their own commands.
  const branchName = data.command?.match(/checkout -b (\S+)/)?.[1] ?? null;
  const copyName = async () => {
    if (!branchName) return;
    const copied = await copyToClipboard(branchName);
    if (copied) toast.success(t("developmentNameCopied"));
    else toast.error(t("developmentCopyError"));
  };

  const copy = async () => {
    if (!data.command) return;
    const copied = await copyToClipboard(data.command);
    if (copied) toast.success(t("developmentCopied"));
    else toast.error(t("developmentCopyError"));
  };

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          delay={200}
          render={
            <DropdownMenuTrigger
              aria-label={t("developmentBranch")}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground pointer-coarse:h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center pointer-coarse:px-3"
            />
          }
        >
          <GitBranch size={13} aria-hidden />
          {data.branches.length > 0 && <span className="tabular-nums">{data.branches.length}</span>}
        </TooltipTrigger>
        <TooltipContent side="bottom">{t("developmentBranch")}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground">
          {t("developmentBranch")}
        </DropdownMenuLabel>
        {data.command && (
          <DropdownMenuItem onClick={copy} className="cursor-pointer gap-2 pointer-coarse:min-h-11">
            <Copy size={14} className="shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span>{t("developmentCopy")}</span>
              <code className="truncate font-mono text-xs text-muted-foreground">{data.command}</code>
            </span>
          </DropdownMenuItem>
        )}
        {branchName && (
          <DropdownMenuItem onClick={copyName} className="cursor-pointer gap-2 pointer-coarse:min-h-11">
            <GitBranch size={14} className="shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span>{t("developmentCopyName")}</span>
              <code className="truncate font-mono text-xs text-muted-foreground">{branchName}</code>
            </span>
          </DropdownMenuItem>
        )}
        {data.branches.length > 0 && <DropdownMenuSeparator />}
        {data.branches.map((branch) => (
          <DropdownMenuItem
            key={branch.name}
            render={<a href={branch.url} target="_blank" rel="noreferrer" />}
            className="cursor-pointer gap-2 pointer-coarse:min-h-11"
          >
            <ExternalLink size={14} className="shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate font-mono text-xs">{branch.name}</span>
          </DropdownMenuItem>
        ))}
        {!data.connected && (
          <>
            <DropdownMenuSeparator />
            <p className="px-2 py-1.5 text-xs text-muted-foreground">
              {t("developmentConnect")}{" "}
              <Link href="/dashboard/organizations" className="text-primary underline underline-offset-2">
                {t("developmentOpenOrganizations")}
              </Link>
            </p>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
