"use client"

import * as React from "react"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export type ConfirmOptions = {
  /** What will happen, in a sentence that names what is affected. */
  message: string
  title?: string
  confirmLabel?: string
  /** The action cannot be undone: the confirm button is red. Defaults to true. */
  destructive?: boolean
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>
type Pending = ConfirmOptions & { resolve: (accepted: boolean) => void }

// Outside the provider (a test, a page that does not mount it) it falls back to the browser's own box, so nothing is skipped.
const ConfirmContext = React.createContext<Confirm>(async ({ message }) => window.confirm(message))

/**
 * The app's own confirmation, instead of the browser's `window.confirm()`: it follows the theme, names what will be
 * affected, puts the focus on Cancel and closes with Escape. A handler reads `if (!(await confirm({ message }))) return;`.
 * Mounted once, in the workspace layout.
 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common")
  const [pending, setPending] = React.useState<Pending | null>(null)

  const confirm = React.useCallback<Confirm>((options) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })), [])

  const finish = (accepted: boolean) => {
    pending?.resolve(accepted)
    setPending(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog open={pending !== null} onOpenChange={(open) => !open && finish(false)}>
        <DialogContent showCloseButton={false} className="sm:max-w-sm" data-testid="confirm-dialog">
          <DialogHeader>
            <DialogTitle>{pending?.title ?? t("confirm")}</DialogTitle>
            <DialogDescription>{pending?.message}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" autoFocus onClick={() => finish(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" variant={pending?.destructive === false ? "default" : "destructive"} onClick={() => finish(true)}>
              {pending?.confirmLabel ?? t("confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): Confirm {
  return React.useContext(ConfirmContext)
}
