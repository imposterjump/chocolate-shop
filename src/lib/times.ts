import type { Times, When } from './types';

export type Day = Times['days'][number];

/** Why nothing can be chosen on a day, as a key of messages/<language>/checkout.json, "when". */
export function whyNot({ closed, windows }: Day): 'tooSoon' | 'closed' | 'full' | undefined {
  if (windows.every(({ reason }) => reason === 'TOO_SOON')) return 'tooSoon';
  if (closed) return 'closed';
  return windows.every(({ reason }) => reason) ? 'full' : undefined;
}

/** The first days that come into question. On the days before them every time begins too soon. */
export const nextDays = ({ days }: Times, count: number) =>
  days.filter((day) => whyNot(day) !== 'tooSoon').slice(0, count);

/** Another day: the same time if it can be had there, otherwise the first one. */
export function timeOn({ day, windows }: Day, before?: When): When | null {
  const free = windows.filter(({ reason }) => !reason);
  const window = free.find(({ id }) => id === before?.windowId) ?? free[0];
  return window ? { day, windowId: window.id } : null;
}

/** What stands on the page: the chosen time, or the earliest one. isGone: it was chosen and cannot be had any more. */
export function timeOf(times: Times, chosen: When | null) {
  const day = times.days.find(({ day }) => day === chosen?.day);
  const window = day?.closed ? undefined : day?.windows.find(({ id }) => id === chosen?.windowId);
  if (chosen && window && !window.reason) {
    return { when: chosen, from: window.from, until: window.until, isGone: false };
  }
  if (!times.first) return null;
  const { from, until, ...when } = times.first;
  return { when, from, until, isGone: chosen !== null };
}
