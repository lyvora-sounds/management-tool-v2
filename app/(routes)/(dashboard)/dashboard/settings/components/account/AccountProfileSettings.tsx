"use client";

import { useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { accountErrorKey, isCancelled } from "./clerkErrors";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Name and photo. The rest of the account (emails, connected accounts) has its own cards. */
export function AccountProfileSettings({ locked = false }: { locked?: boolean }) {
  const t = useTranslations("accountSettings");
  const { isLoaded, user } = useUser();
  const [firstName, setFirstName] = useState<string | null>(null);
  const [lastName, setLastName] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "photo" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  if (!isLoaded || !user) {
    return (
      <div className="rounded-xl border bg-card p-6 shadow-sm" aria-busy="true">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }

  const first = firstName ?? user.firstName ?? "";
  const last = lastName ?? user.lastName ?? "";
  const changed = first !== (user.firstName ?? "") || last !== (user.lastName ?? "");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (locked || !user) return;
    setBusy("save");
    try {
      await user.update({ firstName: first.trim(), lastName: last.trim() });
      setFirstName(null);
      setLastName(null);
      toast.success(t("profileSaved"));
    } catch (error) {
      if (!isCancelled(error)) toast.error(t(accountErrorKey(error)));
    } finally {
      setBusy(null);
    }
  }

  async function changePhoto(file: File | null) {
    if (locked || !user) return;
    if (file && (!file.type.startsWith("image/") || file.size > MAX_PHOTO_BYTES)) {
      toast.error(t("photoInvalid"));
      return;
    }
    setBusy("photo");
    try {
      await user.setProfileImage({ file });
      toast.success(file ? t("photoSaved") : t("photoRemoved"));
    } catch (error) {
      if (!isCancelled(error)) toast.error(t(accountErrorKey(error)));
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <section aria-labelledby="account-profile-title" className="rounded-xl border bg-card p-6 space-y-5 shadow-sm">
      <h2 id="account-profile-title" className="text-lg font-semibold">
        {t("profileTitle")}
      </h2>

      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- Clerk serves the photo from its own address */}
        <img src={user.imageUrl} alt="" className="size-16 rounded-full border object-cover" />
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label={t("photoChoose")}
            data-testid="account-photo-input"
            disabled={locked || busy !== null}
            onChange={(event) => void changePhoto(event.target.files?.[0] ?? null)}
          />
          <Button type="button" variant="outline" size="sm" disabled={locked || busy !== null} onClick={() => fileInput.current?.click()}>
            {busy === "photo" ? <Loader2 className="animate-spin" size={14} /> : null}
            <span>{t("photoChange")}</span>
          </Button>
          {user.hasImage ? (
            <Button type="button" variant="ghost" size="sm" disabled={locked || busy !== null} onClick={() => void changePhoto(null)}>
              {t("photoRemove")}
            </Button>
          ) : null}
        </div>
      </div>

      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("firstName")}
          <Input value={first} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" disabled={locked} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("lastName")}
          <Input value={last} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" disabled={locked} />
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={locked || !changed || busy !== null}>
            {busy === "save" ? <Loader2 className="animate-spin" size={16} /> : null}
            <span>{t("save")}</span>
          </Button>
        </div>
      </form>
    </section>
  );
}
