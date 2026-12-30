import { expect, test } from 'vitest';
import { headings } from '@/lib/sorting';

const heading = (sort: string, by: string, usual = 'last') =>
  headings(sort, usual, (next) => `?${next ?? ''}`)(by, 'Spent');

test('a heading sorts, turns that round, and leads back to the usual order', () => {
  expect(heading('last', 'spent')).toEqual({ name: 'Spent', href: '?spent', way: undefined });
  expect(heading('spent', 'spent')).toEqual({ name: 'Spent', href: '?-spent', way: 'descending' });
  expect(heading('-spent', 'spent')).toEqual({ name: 'Spent', href: '?', way: 'ascending' });
});

test('the heading of the usual order says so, and turns round at once', () => {
  expect(heading('last', 'last')).toMatchObject({ href: '?-last', way: 'descending' });
  expect(heading('-last', 'last')).toMatchObject({ href: '?', way: 'ascending' });
  expect(heading('spent', 'last')).toMatchObject({ href: '?', way: undefined });
});

test('the usual order can also be the one that goes up', () => {
  expect(heading('-due', 'due', '-due')).toMatchObject({ href: '?due', way: 'ascending' });
  expect(heading('due', 'due', '-due')).toMatchObject({ href: '?', way: 'descending' });
});

test('an order that is no column belongs to no heading', () => {
  expect(heading('next', 'due', 'next')).toMatchObject({ href: '?due', way: undefined });
  expect(heading('-due', 'due', 'next')).toMatchObject({ href: '?', way: 'ascending' });
});
