"use client"

import { Checkbox } from "@/components/ui/checkbox"

type ChoiceCheckboxProps = {
  checked: boolean
  /** Same shape as a native checkbox's onChange: read `event.target.checked`. */
  onChange?: (event: { target: { checked: boolean } }) => void
  disabled?: boolean
  id?: string
  className?: string
  "aria-label"?: string
}

/** The library's Checkbox with the surface of `<input type="checkbox">`, so a screen moves over by renaming the tag. */
export function ChoiceCheckbox({ checked, onChange, ...props }: ChoiceCheckboxProps) {
  return <Checkbox checked={checked} onCheckedChange={(next) => onChange?.({ target: { checked: next } })} {...props} />
}
