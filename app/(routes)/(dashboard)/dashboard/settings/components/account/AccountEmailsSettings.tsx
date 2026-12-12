"use client";

import { useState } from "react";
import { useReverification, useUser } from "@clerk/nextjs";
import { Loader2, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { accountErrorKey, isCancelled } from "./clerkErrors";

type EmailResource = NonNullable<ReturnType<typeof useUser>["user"]>["emailAddresses"][number];

/** Where the code that was sent is entered: the address being verified, and nothing else open at the same time. */
type Verifying = { emailId: string } | null;

/**
 * Email addresses: add one, verify it with the code Clerk sends, make it the primary one, remove the others.
 * Clerk keeps the rules (an address another account uses, the primary one cannot be removed, a code expires); this
 * card only says them in the app's words. The changes that need it ask the person to confirm who they are first.
 */
export function AccountEmailsSettings({ locked = false }: { locked?: boolean }) {
  const t = useTranslations("accountSettings");
  const confirm = useConfirm();
  const { isLoaded, user } = useUser();
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [verifying, setVerifying] = useState<Verifying>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const createEmail = useReverification((address: string) => user!.createEmailAddress({ email: address }));
  const makePrimary = useReverification((emailId: string) => user!.update({ primaryEmailAddressId: emailId }));
  const removeEmail = useReverification((emailId: string) => user!.emailAddresses.find((item) => item.id === emailId)!.destroy());

  if (!isLoaded || !user) {
    return (
      <div className="rounded-xl border bg-card p-6 shadow-sm" aria-busy="true">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }

  async function run(action: () => Promise<unknown>, done?: string) {
    if (locked || !user) return false;
    setBusy(true);
    setError("");
    try {
      await action();
      await user.reload();
      if (done) toast.success(done);
      return true;
    } catch (failure) {
      if (!isCancelled(failure)) setError(t(accountErrorKey(failure)));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(target: EmailResource | undefined) {
    if (!target) return;
    const sent = await run(() => target.prepareVerification({ strategy: "email_code" }));
    if (sent) {
      setVerifying({ emailId: target.id });
      setCode("");
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!address) return;
    let created: EmailResource | undefined;
    const added = await run(async () => {
      created = await createEmail(address);
    });
    if (!added || !created) return;
    setEmail("");
    setAdding(false);
    await sendCode(created);
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    const target = user!.emailAddresses.find((item) => item.id === verifying?.emailId);
    if (!target || !code.trim()) return;
    const ok = await run(() => target.attemptVerification({ code: code.trim() }), t("emailVerified"));
    if (ok) {
      setVerifying(null);
      setCode("");
    }
  }

  async function remove(emailId: string, address: string) {
    if (!(await confirm({ message: t("emailRemoveConfirm", { email: address }), confirmLabel: t("remove") }))) return;
    await run(() => removeEmail(emailId), t("emailRemoved"));
  }

  const emails = user.emailAddresses;

  return (
    <section aria-labelledby="account-emails-title" className="rounded-xl border bg-card p-6 space-y-4 shadow-sm">
      <h2 id="account-emails-title" className="text-lg font-semibold">
        {t("emailsTitle")}
      </h2>

      <ul role="list" className="divide-y rounded-lg border">
        {emails.map((item) => {
          const isPrimary = item.id === user.primaryEmailAddressId;
          const verified = item.verification?.status === "verified";
          return (
            <li key={item.id} className="flex flex-col gap-2 p-3" data-testid="account-email">
              <div className="flex flex-wrap items-center gap-2">
                <Mail size={15} className="text-muted-foreground" aria-hidden />
                <span className="text-sm font-medium break-all">{item.emailAddress}</span>
                {isPrimary ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{t("primary")}</span> : null}
                {!verified ? <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{t("unverified")}</span> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!verified ? (
                  <Button type="button" variant="outline" size="sm" disabled={locked || busy} onClick={() => void sendCode(item)}>
                    {t("verify")}
                  </Button>
                ) : null}
                {verified && !isPrimary ? (
                  <Button type="button" variant="outline" size="sm" disabled={locked || busy} onClick={() => void run(() => makePrimary(item.id), t("emailPrimaryChanged"))}>
                    {t("makePrimary")}
                  </Button>
                ) : null}
                {!isPrimary ? (
                  <Button type="button" variant="ghost" size="sm" disabled={locked || busy} onClick={() => void remove(item.id, item.emailAddress)}>
                    {t("remove")}
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">{t("primaryCannotBeRemoved")}</span>
                )}
              </div>

              {verifying?.emailId === item.id ? (
                <form onSubmit={verify} className="flex flex-col gap-2 rounded-md bg-muted/40 p-3">
                  <label className="flex flex-col gap-1.5 text-sm font-medium">
                    {t("codeLabel", { email: item.emailAddress })}
                    <Input
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      disabled={locked}
                      data-testid="account-email-code"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" size="sm" disabled={locked || busy || !code.trim()}>
                      {t("verifyConfirm")}
                    </Button>
                    <Button type="button" variant="ghost" size="sm" disabled={locked || busy} onClick={() => void sendCode(item)}>
                      {t("resendCode")}
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setVerifying(null)}>
                      {t("cancel")}
                    </Button>
                  </div>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>

      {adding ? (
        <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
            {t("emailNew")}
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" autoFocus disabled={locked} />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={locked || busy || !email.trim()}>
              {busy ? <Loader2 className="animate-spin" size={16} /> : null}
              <span>{t("emailAddSend")}</span>
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="outline" size="sm" disabled={locked} onClick={() => setAdding(true)}>
          {t("emailAdd")}
        </Button>
      )}

      {error ? (
        <p role="alert" className="text-sm text-destructive" data-testid="account-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
