"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSignIn } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { Loader2, Search, UserRoundSearch } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type AdminUser = {
  id: string;
  clerkId: string;
  email: string;
  name: string | null;
};

type ImpersonationStart = {
  token: string;
  url: string | null;
  expiresInSeconds: number;
  sessionMaxDurationInSeconds: number;
  target: AdminUser;
};

export function AdminImpersonationClient() {
  const t = useTranslations("impersonation");
  const router = useRouter();
  // Clerk v7 custom-flow API (`SignInFutureResource`): ticket + finalize.
  const { signIn, fetchStatus } = useSignIn();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch("/api/admin/me");
        if (!res.ok) {
          if (!cancelled) setAllowed(false);
          return;
        }
        const data = (await res.json()) as { isPlatformAdmin?: boolean };
        if (!cancelled) setAllowed(Boolean(data.isPlatformAdmin));
      } catch {
        if (!cancelled) setAllowed(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const search = useCallback(async () => {
    const q = query.trim();
    if (q.length < 1) {
      setUsers([]);
      return;
    }
    setSearching(true);
    try {
      const res = await apiFetch(`/api/admin/users?q=${encodeURIComponent(q)}`);
      if (!res.ok) {
        toast.error(t("searchFailed"));
        return;
      }
      const data = (await res.json()) as { users?: AdminUser[] };
      setUsers(data.users ?? []);
    } catch {
      toast.error(t("searchFailed"));
    } finally {
      setSearching(false);
    }
  }, [query, t]);

  const impersonate = async (target: AdminUser) => {
    if (!signIn || startingId || fetchStatus === "fetching") return;
    setStartingId(target.id);
    try {
      const res = await apiFetch("/api/admin/impersonation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: target.id }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        toast.error(body?.message ?? t("startFailed"));
        return;
      }
      const data = (await res.json()) as ImpersonationStart;
      const ticketResult = await signIn.ticket({ ticket: data.token });
      if (ticketResult.error) {
        toast.error(ticketResult.error.message || t("startFailed"));
        return;
      }
      if (signIn.status !== "complete") {
        toast.error(t("startFailed"));
        return;
      }
      const finalizeResult = await signIn.finalize();
      if (finalizeResult.error) {
        toast.error(finalizeResult.error.message || t("startFailed"));
        return;
      }
      toast.success(t("started", { user: target.email }));
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error(t("startFailed"));
    } finally {
      setStartingId(null);
    }
  };

  if (allowed === null) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
        <Loader2 className="animate-spin" size={16} aria-hidden />
        {t("loading")}
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="mx-auto max-w-2xl space-y-2 p-6">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("forbidden")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          <UserRoundSearch size={20} aria-hidden />
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
        />
        <Button type="submit" disabled={searching || query.trim().length < 1}>
          {searching ? <Loader2 className="animate-spin" size={16} /> : <Search size={16} />}
          <span className="ml-2">{t("search")}</span>
        </Button>
      </form>

      {users.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noResults")}</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{user.name || user.email}</p>
                <p className="truncate text-sm text-muted-foreground">{user.email}</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={startingId === user.id || fetchStatus === "fetching"}
                onClick={() => void impersonate(user)}
              >
                {startingId === user.id ? t("starting") : t("impersonate")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
