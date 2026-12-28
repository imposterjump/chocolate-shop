/** The web address of an item, from its English name. */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD') // splits é into e and its accent, the next line drops the accent
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-|-$/g, '');
  return /[a-z]/.test(slug) ? slug : 'item';
}
