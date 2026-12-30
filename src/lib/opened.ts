import { isCalm } from './movement';

/**
 * What was pressed has opened something below it, on a phone often behind the bar. Then the pressed row goes up to the
 * header, and what it has opened follows it. Nothing moves if all of it is in sight already.
 */
export const showOpened = (pressed: Element) =>
  requestAnimationFrame(() => {
    const end = pressed.closest('details, section')?.getBoundingClientRect().bottom ?? 0;
    const bar = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0;
    if (end <= innerHeight - bar) return;
    pressed.closest('summary, label')?.scrollIntoView({ behavior: isCalm() ? 'instant' : 'smooth' });
  });
