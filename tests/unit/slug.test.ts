import { expect, test } from 'vitest';
import { slugify } from '@/lib/slug';

test.each([
  ['Pistachio & orange blossom', 'pistachio-orange-blossom'],
  ['  The Rose Box  ', 'the-rose-box'],
  ['Crème brûlée', 'creme-brulee'],
  ['Box 25', 'box-25'],
  ['علبة المساء', 'item'],
  ['25', 'item'],
  ['', 'item'],
])('"%s" becomes %s', (name, slug) => {
  expect(slugify(name)).toBe(slug);
});

test('at most 60 characters, never ending with a dash', () => {
  expect(slugify('a'.repeat(80))).toBe('a'.repeat(60));
  expect(slugify(`${'a'.repeat(59)} box`)).toBe('a'.repeat(59));
});
