// One text file per area and language: messages/<language>/<area>.json
export const AREAS = [
  'common',
  'errors',
  'home',
  'item',
  'cart',
  'checkout',
  'order',
  'account',
  'info',
  'email',
  'admin',
] as const;
export type Area = (typeof AREAS)[number];
