"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/apiClient";
import { Loader2, Mail, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";

type Status = {
  email: string;
  emailEnabled: boolean;
  phone: string | null;
  phoneEnabled: boolean;
  totpEnabled: boolean;
};

type Setup =
  | { kind: "idle" }
  | { kind: "email-code" }
  | { kind: "phone" }
  | { kind: "phone-code"; phone: string }
  | { kind: "totp"; secret: string; qr: string };

async function postSecurity(body: Record<string, string>) {
  const res = await apiFetch("/api/settings/security", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export function TwoFactorSettings({ locked = false }: { locked?: boolean } = {}) {
  const t = useTranslations("settings");
  const [status, setStatus] = useState<Status | null>(null);
  const [setup, setSetup] = useState<Setup>({ kind: "idle" });
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    apiFetch("/api/settings/security")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStatus(data);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, []);

  function explain(errorCode: string) {
    if (errorCode === "impersonating" || errorCode === "forbidden_impersonating") {
      return t("accountSecurityLocked");
    }
    if (errorCode === "invalid_phone") return t("mfaInvalidPhone");
    if (errorCode === "too_many") return t("mfaTooMany");
    if (errorCode === "send_failed") return t("mfaSendFailed");
    if (errorCode === "too_soon") return t("mfaTooSoon");
    return t("mfaInvalidCode");
  }

  async function run(body: Record<string, string>, onOk?: (data: Record<string, unknown>) => void) {
    if (locked) {
      setError(t("accountSecurityLocked"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await postSecurity(body);
      if (!ok) {
        setError(explain(String(data.error ?? data.message ?? "")));
        return;
      }
      if (data.emailEnabled !== undefined || data.totpEnabled !== undefined) {
        setStatus(data as Status);
      }
      onOk?.(data);
    } catch {
      setError(t("mfaSendFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (!status) {
    return (
      <div className="rounded-xl border bg-card p-4 flex justify-center">
        {failed ? (
          <p className="text-sm text-destructive">{t("loadError")}</p>
        ) : (
          <Loader2 className="animate-spin text-muted-foreground" size={22} />
        )}
      </div>
    );
  }

  return (
    <section className="rounded-xl border bg-card overflow-hidden">
      <div className="px-4 py-3 border-b">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-primary/10 text-primary">
            <ShieldCheck size={15} />
          </div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-semibold">{t("mfaTitle")}</h2>
            <InfoBubble text={t("mfaDesc")} align="start" />
          </div>
        </div>
        {locked ? (
          <p className="mt-2 text-xs text-muted-foreground" data-testid="settings-mfa-impersonation-locked">
            {t("accountSecurityLocked")}
          </p>
        ) : null}
      </div>

      <FactorRow
        icon={<Mail size={15} />}
        title={t("mfaEmail")}
        info={t("mfaEmailDesc", { email: status.email })}
        statusText={status.emailEnabled ? t("mfaEmailOn") : undefined}
        enabled={status.emailEnabled}
        actionLabel={status.emailEnabled ? t("mfaDisable") : t("mfaSetUp")}
        disabled={busy || locked}
        onAction={() => {
          setError("");
          setCode("");
          if (status.emailEnabled) {
            void run({ action: "email-disable" }, () => setSetup({ kind: "idle" }));
          } else {
            void run({ action: "email-send" }, () => setSetup({ kind: "email-code" }));
          }
        }}
      >
        {setup.kind === "email-code" && !status.emailEnabled && !locked && (
          <CodeForm
            hint={t("mfaCodeSent", { email: status.email })}
            code={code}
            placeholder={t("mfaCodePlaceholder")}
            busy={busy}
            confirmLabel={t("mfaVerify")}
            cancelLabel={t("mfaCancel")}
            onCode={setCode}
            onCancel={() => setSetup({ kind: "idle" })}
            onConfirm={() =>
              void run({ action: "email-verify", code }, () => {
                setSetup({ kind: "idle" });
                setCode("");
              })
            }
          />
        )}
      </FactorRow>

      <FactorRow
        icon={<Smartphone size={15} />}
        title={t("mfaPhone")}
        info={t("mfaPhoneDesc")}
        statusText={
          status.phoneEnabled && status.phone
            ? t("mfaPhoneOn", { phone: status.phone })
            : undefined
        }
        enabled={status.phoneEnabled}
        actionLabel={status.phoneEnabled ? t("mfaDisable") : t("mfaSetUp")}
        disabled={busy || locked}
        onAction={() => {
          setError("");
          setCode("");
          if (status.phoneEnabled) {
            void run({ action: "phone-disable" }, () => setSetup({ kind: "idle" }));
          } else {
            setPhone("");
            setSetup({ kind: "phone" });
          }
        }}
      >
        {setup.kind === "phone" && !locked && (
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <Input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder={t("mfaPhonePlaceholder")}
              autoComplete="tel"
              className="h-8 rounded-lg px-2.5 text-sm"
            />
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="xs"
                className="rounded-lg"
                disabled={busy || !phone.trim()}
                onClick={() =>
                  void run({ action: "phone-send", phone }, (data) =>
                    setSetup({ kind: "phone-code", phone: String(data.phone ?? phone) }),
                  )
                }
              >
                {t("mfaSendCode")}
              </Button>
              <Button type="button" variant="outline" size="xs" className="rounded-lg" onClick={() => setSetup({ kind: "idle" })}>
                {t("mfaCancel")}
              </Button>
            </div>
          </div>
        )}
        {setup.kind === "phone-code" && !locked && (
          <CodeForm
            hint={t("mfaCodeSentPhone", { email: status.email, phone: setup.phone })}
            code={code}
            placeholder={t("mfaCodePlaceholder")}
            busy={busy}
            confirmLabel={t("mfaVerify")}
            cancelLabel={t("mfaCancel")}
            onCode={setCode}
            onCancel={() => setSetup({ kind: "idle" })}
            onConfirm={() =>
              void run({ action: "phone-verify", code }, () => {
                setSetup({ kind: "idle" });
                setCode("");
              })
            }
          />
        )}
      </FactorRow>

      <FactorRow
        icon={<QrCode size={15} />}
        title={t("mfaTotp")}
        info={t("mfaTotpDesc")}
        statusText={status.totpEnabled ? t("mfaTotpOn") : undefined}
        enabled={status.totpEnabled}
        actionLabel={status.totpEnabled ? t("mfaDisable") : t("mfaSetUp")}
        disabled={busy || locked}
        onAction={() => {
          setError("");
          setCode("");
          if (status.totpEnabled) {
            void run({ action: "totp-disable" }, () => setSetup({ kind: "idle" }));
          } else {
            void run({ action: "totp-start" }, (data) =>
              setSetup({
                kind: "totp",
                secret: String(data.secret ?? ""),
                qr: String(data.qr ?? ""),
              }),
            );
          }
        }}
      >
        {setup.kind === "totp" && !status.totpEnabled && !locked && (
          <div className="mt-2.5 space-y-2.5">
            {setup.qr && (
              // The QR is a local data URL, so the image optimizer cannot fetch it.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={setup.qr}
                alt={t("mfaTotp")}
                width={220}
                height={220}
                className="rounded-lg border bg-white p-2"
              />
            )}
            <p className="text-xs text-muted-foreground">{t("mfaSecret")}</p>
            <code className="block text-xs break-all bg-muted px-2 py-1.5 rounded">{setup.secret}</code>
            <CodeForm
              hint=""
              code={code}
              placeholder={t("mfaCodePlaceholder")}
              busy={busy}
              confirmLabel={t("mfaVerify")}
              cancelLabel={t("mfaCancel")}
              onCode={setCode}
              onCancel={() => setSetup({ kind: "idle" })}
              onConfirm={() =>
                void run({ action: "totp-verify", code }, () => {
                  setCode("");
                  setSetup({ kind: "idle" });
                })
              }
            />
          </div>
        )}
      </FactorRow>

      {error && <p className="px-4 py-2.5 text-xs text-destructive">{error}</p>}
    </section>
  );
}

function FactorRow({
  icon,
  title,
  info,
  statusText,
  enabled,
  actionLabel,
  disabled,
  onAction,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  info: string;
  statusText?: string;
  enabled: boolean;
  actionLabel: string;
  disabled: boolean;
  onAction: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="px-4 py-2.5 border-b last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="text-muted-foreground">{icon}</div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium">{title}</p>
              <InfoBubble text={info} align="start" />
            </div>
            {statusText && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">{statusText}</p>
            )}
          </div>
        </div>
        <Button
          type="button"
          size="xs"
          className="rounded-lg shrink-0"
          variant={enabled ? "outline" : "default"}
          disabled={disabled}
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      </div>
      {children}
    </div>
  );
}

function CodeForm({
  hint,
  code,
  placeholder,
  busy,
  confirmLabel,
  cancelLabel,
  onCode,
  onConfirm,
  onCancel,
}: {
  hint: string;
  code: string;
  placeholder: string;
  busy: boolean;
  confirmLabel: string;
  cancelLabel: string;
  onCode: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="mt-2.5 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        onConfirm();
      }}
    >
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={code}
          onChange={(event) => onCode(event.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder={placeholder}
          className="h-8 max-w-48 rounded-lg px-2.5 text-sm"
        />
        <div className="flex gap-1.5">
          <Button type="submit" size="xs" className="rounded-lg" disabled={busy || code.trim().length < 6}>
            {busy ? <Loader2 className="animate-spin" size={14} /> : confirmLabel}
          </Button>
          <Button type="button" variant="outline" size="xs" className="rounded-lg" onClick={onCancel}>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
