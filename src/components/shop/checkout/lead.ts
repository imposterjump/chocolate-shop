/** Leads to the first place where something is wrong, also into the last look, which may be folded. */
export function lead(form: HTMLElement) {
  for (const place of form.querySelectorAll<HTMLElement>('[aria-invalid="true"], [data-wrong]')) {
    const fold = place.closest('details');
    if (fold) fold.open = true;
    if (!place.offsetParent) continue; // the lines stand twice, once for phones and once for wide screens
    place.focus({ preventScroll: true });
    place.scrollIntoView({ block: 'center' });
    return;
  }
}
