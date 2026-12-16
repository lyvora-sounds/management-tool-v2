"use client";

import { useState } from "react";
import { useReverification, useUser } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { accountErrorKey, isCancelled } from "./clerkErrors";

const PROVIDERS = [
  { strategy: "oauth_google", provider: "google", label: "Google" },
  { strategy: "oauth_github", provider: "github", label: "GitHub" },
] as const;

/**
 * The accounts the person signs in with besides a password: Google and GitHub. Connecting sends them to the
 * provider and back; removing the only way to sign in is refused by Clerk, and said here in plain words.
 */
export function AccountConnectedSettings({ locked = false }: { locked?: boolean }) {
  const t = useTranslations("accountSettings");
  const confirm = useConfirm();
  const { isLoaded, user } = useUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connect = useReverification((strategy: (typeof PROVIDERS)[number]["strategy"]) =>
    user!.createExternalAccount({ strategy, redirectUrl: window.location.href }),
  );
  const disconnect = useReverification((accountId: string) => user!.externalAccounts.find((item) => item.id === accountId)!.destroy());

  if (!isLoaded || !user) {
    return (
      <div className="rounded-xl border bg-card p-4" aria-busy="true">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }

  const accounts = user.externalAccounts;
  const missing = PROVIDERS.filter((item) => !accounts.some((account) => account.provider === item.provider));

  async function add(strategy: (typeof PROVIDERS)[number]["strategy"]) {
    if (locked) return;
    setBusy(true);
    setError("");
    try {
      const account = await connect(strategy);
      const url = account?.verification?.externalVerificationRedirectURL;
      if (url) window.location.href = url.toString();
    } catch (failure) {
      if (!isCancelled(failure)) setError(t(accountErrorKey(failure)));
    } finally {
      setBusy(false);
    }
  }

  async function remove(accountId: string, label: string) {
    if (locked) return;
    if (!(await confirm({ message: t("connectedRemoveConfirm", { provider: label }), confirmLabel: t("disconnect") }))) return;
    setBusy(true);
    setError("");
    try {
      await disconnect(accountId);
      await user!.reload();
      toast.success(t("connectedRemoved", { provider: label }));
    } catch (failure) {
      if (!isCancelled(failure)) setError(t(accountErrorKey(failure)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="account-connected-title" className="rounded-xl border bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="account-connected-title" className="text-sm font-semibold">
          {t("connectedTitle")}
        </h2>
        {missing.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {missing.map((item) => (
              <Button key={item.strategy} type="button" variant="outline" size="xs" className="rounded-lg" disabled={locked || busy} onClick={() => void add(item.strategy)}>
                {t("connectProvider", { provider: item.label })}
              </Button>
            ))}
          </div>
        ) : null}
      </div>

      {accounts.length === 0 ? <p className="text-xs text-muted-foreground">{t("connectedNone")}</p> : null}
      <ul role="list" className="divide-y rounded-lg border border-border/80 empty:hidden">
        {accounts.map((account) => {
          const label = PROVIDERS.find((item) => item.provider === account.provider)?.label ?? account.provider;
          return (
            <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-testid="account-connected">
              <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-sm font-medium">{label}</span>
                <span className="text-xs text-muted-foreground break-all">{account.emailAddress || account.username}</span>
              </div>
              <Button type="button" variant="ghost" size="xs" className="shrink-0 rounded-lg text-muted-foreground hover:text-destructive" disabled={locked || busy} onClick={() => void remove(account.id, label)}>
                {t("disconnect")}
              </Button>
            </li>
          );
        })}
      </ul>

      {error ? (
        <p role="alert" className="text-xs text-destructive" data-testid="account-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
