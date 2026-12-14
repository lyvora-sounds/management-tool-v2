"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ConfirmModal } from "@/components/Shared/ModalDeleteConfirmation/ModalDeleteConfirmation";
import { clearLocalFirstDb } from "@/lib/local-first/db";
import { clearBoardImpersonation } from "@/lib/boardImpersonation";
import { SidebarUserFooterProps } from "./SidebarUserFooter.types";

export function SidebarUserFooter({ name, email, imageUrl }: SidebarUserFooterProps) {
  const { signOut } = useClerk();
  const router = useRouter();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const t = useTranslations("sidebar");
  const tCommon = useTranslations("common");

  const handleSignOut = async () => {
    clearBoardImpersonation();
    await clearLocalFirstDb().catch(() => {});
    signOut(() => router.push("/"));
  };

  return (
    <>
      <ConfirmModal
        open={confirmSignOut}
        title={t("signOut")}
        description={t("signOutConfirm")}
        confirmLabel={t("signOut")}
        cancelLabel={tCommon("cancel")}
        variant="warning"
        onConfirm={handleSignOut}
        onCancel={() => setConfirmSignOut(false)}
      />

      <div className="flex items-center gap-1 overflow-hidden">
        {/* Los datos de la cuenta se editan en Ajustes, no en un modal aparte */}
        <Link
          href="/dashboard/settings"
          title={name ?? email}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-0.5 py-2 text-left transition-colors hover:bg-sidebar-accent"
        >
          <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 bg-muted flex items-center justify-center">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={name ?? email}
                width={32}
                height={32}
                className="object-cover"
              />
            ) : (
              <span className="text-sm font-semibold text-muted-foreground">
                {(name ?? email).charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 whitespace-nowrap transition-opacity duration-150 group-data-[collapsible=icon]:opacity-0">
            {name && <p className="text-sm font-medium truncate">{name}</p>}
            <p
              className={`truncate text-muted-foreground ${name ? "text-xs" : "text-sm"}`}
            >
              {email}
            </p>
          </div>
        </Link>

        <button
          onClick={() => setConfirmSignOut(true)}
          title={t("signOut")}
          aria-label={t("signOut")}
          className="shrink-0 rounded-xl p-2 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-destructive group-data-[collapsible=icon]:hidden"
        >
          <LogOut size={16} />
        </button>
      </div>
    </>
  );
}
