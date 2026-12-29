/** The cookie that says: this browser knows the shop, no welcome any more. Not secret, and it holds nothing about anybody. */
export const ENTRY = { name: 'entry', path: '/', maxAge: 180 * 24 * 60 * 60, sameSite: 'lax' } as const;
