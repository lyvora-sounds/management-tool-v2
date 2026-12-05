"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select"

type Option = { value: string; label: React.ReactNode; disabled?: boolean }

/** The `<option>` elements among the children (through fragments and arrays), as plain data. */
function collectOptions(children: React.ReactNode): Option[] {
  const options: Option[] = []
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    const props = child.props as { value?: string | number; disabled?: boolean; children?: React.ReactNode }
    if (child.type === "option") {
      options.push({ value: String(props.value ?? props.children ?? ""), label: props.children, disabled: props.disabled })
    } else if (child.type === React.Fragment) {
      options.push(...collectOptions(props.children))
    }
  })
  return options
}

type ChoiceSelectProps = {
  value: string | number
  /** Same shape as a native select's onChange: read `event.target.value`. */
  onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void
  /** `<option value>label</option>` elements, exactly as for a native select. */
  children: React.ReactNode
  className?: string
  disabled?: boolean
  id?: string
  name?: string
  required?: boolean
  title?: string
  "aria-label"?: string
}

/**
 * The library's Select with the surface of a native `<select>`: the same `value`, `onChange(event.target.value)` and
 * `<option>` children, so a screen can move from the browser's menu to ours by renaming the tag. The menu follows the
 * theme and the density, has the same keyboard behaviour everywhere (arrows, type to jump, Escape) and shows the
 * chosen option's label, not its value.
 */
export function ChoiceSelect({ value, onChange, children, className, disabled, id, name, required, title, "aria-label": ariaLabel }: ChoiceSelectProps) {
  const options = collectOptions(children)
  const items = Object.fromEntries(options.map((option) => [option.value, option.label]))
  const current = String(value)
  return (
    <Select
      items={items}
      value={current}
      name={name}
      required={required}
      disabled={disabled}
      onValueChange={(next) => {
        const text = next == null ? "" : String(next)
        onChange?.({ target: { value: text }, currentTarget: { value: text } })
      }}
    >
      <SelectTrigger id={id} title={title} aria-label={ariaLabel} className={cn("rounded-lg bg-background", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
