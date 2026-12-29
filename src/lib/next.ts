/** What an address of ours looks like. No dots in its path: a browser shortens "/..//evil.example" to "//evil.example". */
const OURS = /^\/([\w-]+(\/[\w-]+)*)?([?#][^\s\\]*)?$/;
/** Where to go after signing in. Only to a page of ours: anybody can send somebody a link with another address in it. */
export const safeNext = (value: unknown) => (typeof value === 'string' && OURS.test(value) ? value : '/');

/** The same page with its language in front, for whoever comes back from outside. */
export const addressOf = (locale: string, next: string) => `/${locale}${next === '/' ? '' : next}`;
