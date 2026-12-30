import type { KeyboardEvent } from 'react';

/** "Next" on the keyboard of a phone goes to the next field. It must never send a long form that is half full. */
export function goOn(event: KeyboardEvent<HTMLFormElement>) {
  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
  if (!(event.target instanceof HTMLInputElement) || event.target.type === 'file') return;
  event.preventDefault();
  const fields = [...event.currentTarget.querySelectorAll<HTMLElement>('.input:not(details:not([open]) *)')];
  const at = fields.indexOf(event.target);
  if (at < 0) return;
  const next = fields[at + 1];
  if (!next) return event.target.blur();
  next.focus();
  if (next instanceof HTMLTextAreaElement) next.setSelectionRange(next.value.length, next.value.length);
}

/** Leads to a field where something is wrong. To the middle: Safari would show only a part of it, without its name. */
export function leadTo(field: Element) {
  const fold = field.closest('details');
  if (fold) fold.open = true;
  (field as HTMLElement).focus({ preventScroll: true });
  field.scrollIntoView({ block: 'center' });
}
