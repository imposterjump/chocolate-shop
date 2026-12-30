/**
 * For the ref of a field whose value React keeps. On a slow phone somebody types or ticks before the page has started.
 * React leaves that in the field but tells nobody, so the page would show one thing and send another. This tells it, once,
 * before anything else happens. What a browser fills in after "Back" is told as well: where that would be wrong,
 * autoComplete is off.
 */
export function typedEarly(field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null) {
  if (!field) return;
  if (field instanceof HTMLSelectElement) {
    const before = [...field.options].find((option) => option.defaultSelected);
    if (before && !before.selected) field.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (field instanceof HTMLInputElement && (field.type === 'checkbox' || field.type === 'radio')) {
    if (field.checked === field.defaultChecked || (field.type === 'radio' && !field.checked)) return;
    field.checked = field.defaultChecked;
    field.click();
    return;
  }
  const { value, defaultValue } = field;
  if (value === defaultValue) return;
  // React compares with what it has set itself, so it is set back first, and then typed behind its back
  field.value = defaultValue;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set?.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
}
