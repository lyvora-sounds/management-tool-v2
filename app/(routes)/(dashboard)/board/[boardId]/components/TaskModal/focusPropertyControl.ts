/** Focuses a property's control once it is on screen, and opens its picker when it is a button or a select. */
export function focusPropertyControl(key: string) {
  const root = key.startsWith("cf:")
    ? document.querySelector(`[data-custom-field="${key.slice(3)}"]`)
    : document.querySelector(`[data-prop="${key}"]`);
  // Never the button that takes the property off: it can come before the control, and clicking it would undo the adding.
  const target = root?.querySelector<HTMLElement>("button:not([data-remove-property]), [role=combobox], input, select");
  target?.focus();
  // Attachments only show their button: opening the file picker is the person's next click, not ours.
  if (key !== "attach" && target && (target.tagName === "BUTTON" || target.getAttribute("role") === "combobox")) target.click();
}
