"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copyToClipboard } from "@/lib/copyText";
import { mcpConnectionSnippet } from "@/lib/mcp/connectionName";
import { apiFetch } from "@/lib/apiClient";
import { InfoBubble } from "@/components/Shared/InfoBubble/InfoBubble";
import { ChoiceCheckbox } from "@/components/ui/choice-checkbox";

export type McpProvider = "chatgpt" | "claude" | "grok-build" | "other";
type OAuthClient = { id: string; redirectUris: string[]; allowWrite: boolean };
export const MCP_PROVIDERS: McpProvider[] = ["chatgpt", "claude", "grok-build", "other"];
export const MCP_PROVIDER_NAMES: Record<McpProvider, string> = { chatgpt: "ChatGPT", claude: "Claude", "grok-build": "Grok Build", other: "Other" };
const docs = {
  chatgpt: "https://developers.openai.com/api/docs/guides/custom-mcp-server",
  claude: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
  "grok-build": "https://grok.com/product/build",
  other: "https://modelcontextprotocol.io/docs/getting-started/intro",
};

export function McpConnectionGuide({
  endpoint,
  connectionName,
  provider,
  onProviderChange,
  token,
  tokenSlot,
  advancedSlot,
}: {
  endpoint: string;
  connectionName: string;
  provider: McpProvider;
  onProviderChange: (provider: McpProvider) => void;
  /** The token just created, to put in the snippet in place of the placeholder. */
  token: string;
  /** Where a person makes the token that header-based apps need (Grok Build, other). */
  tokenSlot: React.ReactNode;
  /** Scope and write access, folded away. */
  advancedSlot: React.ReactNode;
}) {
  const t = useTranslations("mcpGuide");
  const [activeStep, setActiveStep] = useState<number | null>(1);
  const [callback, setCallback] = useState("");
  const [allowWrite, setAllowWrite] = useState(false);
  const [clients, setClients] = useState<OAuthClient[]>([]);
  const [created, setCreated] = useState<(OAuthClient & { secret: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const oauth = provider === "chatgpt" || provider === "claude";
  // Un cliente es de Claude si vuelve a una URL de claude.ai o claude.com (son fijas).
  const isClaudeClient = (client: OAuthClient) => /^https:\/\/claude\.(ai|com)\//.test(client.redirectUris[0] ?? "");
  const providerClients = clients.filter((client) => isClaudeClient(client) === (provider === "claude"));

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/settings/mcp/oauth-clients").then(async (response) => {
      if (!response.ok) throw new Error("load");
      const data = await response.json();
      if (!cancelled) setClients(data);
    }).catch(() => { if (!cancelled) toast.error(t("loadError")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [t]);

  async function copy(value: string) {
    if (await copyToClipboard(value)) toast.success(t("copied"));
    else toast.error(t("copyError"));
  }

  async function createClient(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await apiFetch("/api/settings/mcp/oauth-clients", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(provider === "claude" ? { provider: "claude", allowWrite } : { redirectUri: callback.trim(), allowWrite }),
      });
      if (!response.ok) throw new Error("create");
      const client = await response.json();
      setCreated(client); setClients((current) => [client, ...current]);
    } catch { toast.error(t("createError")); }
    finally { setBusy(false); }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      const response = await apiFetch("/api/settings/mcp/oauth-clients", {
        method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error("revoke");
      setClients((current) => current.filter((client) => client.id !== id));
      if (created?.id === id) setCreated(null);
      toast.success(t("revoked"));
    } catch { toast.error(t("revokeError")); }
    finally { setBusy(false); }
  }

  const snippet = mcpConnectionSnippet(provider === "grok-build" ? "grok-build" : "header", endpoint, connectionName, token);

  return <section className="overflow-hidden rounded-xl border bg-card" aria-label={t("title")}>
    <div className="flex flex-col gap-2.5 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <h3 className="text-sm font-semibold">{t("title")}</h3>
      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap" role="group" aria-label={t("provider")}>
        {MCP_PROVIDERS.map((item) => <Button key={item} type="button" size="xs" className="rounded-lg px-3" variant={provider === item ? "default" : "outline"} aria-pressed={provider === item} onClick={() => { onProviderChange(item); setActiveStep(1); setCreated(null); }}>{item === "other" ? t("otherName") : MCP_PROVIDER_NAMES[item]}</Button>)}
      </div>
    </div>
    <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="space-y-3 p-4 lg:border-r">
        <p className="text-xs leading-relaxed text-muted-foreground">{t(`${provider}.intro`)}</p>
        <ol className="space-y-1.5">
          {([1, 2, 3, 4] as const).map((step) => <li key={step} className={`rounded-lg border transition-colors ${activeStep === step ? "border-primary/25 bg-primary/5" : ""}`}>
            <button type="button" className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium" aria-expanded={activeStep === step} aria-controls={`mcp-step-${step}`} onClick={() => setActiveStep(activeStep === step ? null : step)}>
              <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs ${activeStep === step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{step}</span>
              <span className="flex-1">{t(`stepTitles.${provider}.${step}`)}</span>
              <span aria-hidden="true" className="text-muted-foreground">{activeStep === step ? "−" : "+"}</span>
            </button>
            <div id={`mcp-step-${step}`} hidden={activeStep !== step} className="px-3 pb-3 pl-11 text-xs leading-relaxed text-muted-foreground">{t(`${provider}.step${step}`)}</div>
          </li>)}
        </ol>
        <details className="text-xs leading-relaxed text-muted-foreground"><summary className="cursor-pointer font-medium">{t("accessTitle")}</summary><p className="mt-2">{t("intro")}</p><p className="mt-2">{t("tools")}</p></details>
      </div>
      <div className="min-w-0 space-y-3.5 bg-muted/20 p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="mcp-endpoint" className="text-xs font-medium text-muted-foreground">{t("endpoint")}</Label>
            <InfoBubble text={t("multipleHint")} align="start" />
          </div>
          <div className="flex gap-1.5"><Input id="mcp-endpoint" readOnly value={endpoint} className="h-8 min-w-0 rounded-lg bg-background px-2.5 font-mono text-xs" /><Button type="button" size="sm" variant="outline" className="rounded-lg text-xs" onClick={() => copy(endpoint)}>{t("copy")}</Button></div>
        </div>
    {oauth ? <div className="space-y-3">
      <form onSubmit={createClient} className="space-y-2.5">
        {provider === "chatgpt" && <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="mcp-oauth-callback" className="text-xs font-medium text-muted-foreground">{t("callback")}</Label>
            <InfoBubble text={t("callbackHint")} align="start" />
          </div>
          <Input id="mcp-oauth-callback" type="url" value={callback} onChange={(event) => setCallback(event.target.value)} placeholder="https://chatgpt.com/connector_platform_oauth_redirect" required className="h-8 rounded-lg px-2.5 text-sm" />
        </div>}
        <label className="flex items-center gap-2 text-xs"><ChoiceCheckbox checked={allowWrite} onChange={(event) => setAllowWrite(event.target.checked)} />{t("allowWrite")}</label>
        <Button type="submit" size="sm" className="rounded-lg text-xs" disabled={busy || (provider === "chatgpt" && !callback.trim())}>{t("generate")}</Button>
      </form>
      {created && <div className="rounded-lg border border-amber-300 p-3 space-y-2">
        <p className="text-xs font-medium">{t("secretOnce")}</p>
        <Label htmlFor="mcp-oauth-client-id" className="text-xs text-muted-foreground">{t("clientId")}</Label>
        <div className="flex gap-1.5"><Input id="mcp-oauth-client-id" readOnly value={created.id} className="h-8 rounded-lg px-2.5 font-mono text-xs" /><Button type="button" size="sm" variant="outline" className="rounded-lg text-xs" onClick={() => copy(created.id)}>{t("copy")}</Button></div>
        <Label htmlFor="mcp-oauth-client-secret" className="text-xs text-muted-foreground">{t("clientSecret")}</Label>
        <div className="flex gap-1.5"><Input id="mcp-oauth-client-secret" type="password" readOnly value={created.secret} autoComplete="off" className="h-8 rounded-lg px-2.5 text-sm" /><Button type="button" size="sm" variant="outline" className="rounded-lg text-xs" onClick={() => copy(created.secret)}>{t("copy")}</Button></div>
        <p className="text-xs text-muted-foreground">{t(provider === "claude" ? "credentialsHintClaude" : "credentialsHint")}</p>
      </div>}
      {loading && <p className="text-xs text-muted-foreground">{t("loading")}</p>}
      {providerClients.length > 0 && <details className="space-y-2"><summary className="cursor-pointer text-xs font-semibold">{t(provider === "claude" ? "clientsClaude" : "clients")} ({providerClients.length})</summary><p className="text-xs text-muted-foreground">{t("revokeHint")}</p>
        {providerClients.map((client) => <div key={client.id} className="flex items-start justify-between gap-2 rounded-md border px-2.5 py-2"><div className="min-w-0"><code className="block truncate text-xs">{client.id}</code><p className="break-all text-xs text-muted-foreground">{client.redirectUris[0]}</p></div><Button type="button" size="xs" variant="outline" className="rounded-lg" disabled={busy} onClick={() => revoke(client.id)}>{t("revoke")}</Button></div>)}
      </details>}
    </div> : <div className="space-y-3">
      {tokenSlot}
      <div className="space-y-1.5">
        <pre className="overflow-x-auto rounded-lg border bg-muted p-2.5 text-xs" data-testid="mcp-snippet">{snippet}</pre>
        <div className="flex items-center gap-2">
          <Button type="button" size="xs" variant="outline" className="rounded-lg" onClick={() => copy(snippet)}>{t("copy")}</Button>
          <InfoBubble text={t("tokenHint")} align="start" />
        </div>
      </div>
      {provider === "other" && <details className="text-xs">
        <summary className="cursor-pointer font-medium text-muted-foreground">{t("otherClients")}</summary>
        <p className="mt-2 text-muted-foreground">{t("otherGrok")}</p>
        <pre className="mt-1 overflow-x-auto rounded-lg border bg-muted p-2.5">{mcpConnectionSnippet("grok", endpoint, connectionName, token)}</pre>
        <p className="mt-2 text-muted-foreground">{t("otherGemini")}</p>
        <pre className="mt-1 overflow-x-auto rounded-lg border bg-muted p-2.5">{mcpConnectionSnippet("gemini", endpoint, connectionName, token)}</pre>
      </details>}
    </div>}
        {advancedSlot}
      </div>
    </div>
    <div className="flex flex-col gap-2 border-t px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t("test")}</p>
        <a className="text-xs font-medium text-primary hover:underline" href={docs[provider]} target="_blank" rel="noreferrer">{t("officialDocs", { provider: provider === "other" ? t("otherName") : MCP_PROVIDER_NAMES[provider] })} ↗</a>
      </div>
      <details className="text-xs leading-relaxed"><summary className="cursor-pointer text-muted-foreground">{t("troubleshootingTitle")}</summary><p className="mt-2 text-muted-foreground">{t("troubleshooting")}</p><a className="mt-2 inline-block text-primary hover:underline" href="https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation" target="_blank" rel="noreferrer">{t("vercelDocs")}</a></details>
    </div>
  </section>;
}
