import { expect, test } from 'vitest';
import { photoWidths } from '@/lib/photo';

test.each([
  [2400, [480, 960, 1600, 2400]],
  [5000, [480, 960, 1600, 2400]],
  [1600, [480, 960, 1600]], // every cut-out
  [1000, [480, 960]], // nothing is enlarged
  [300, [300]], // smaller than the smallest: kept as it is
])('a photo %i wide exists in %j', (width, expected) => {
  expect(photoWidths(width)).toEqual(expected);
});

test('the page finds the same widths from the largest file as the upload did from the original', () => {
  for (const original of [300, 480, 1000, 1599, 1600, 2399, 9000]) {
    const written = photoWidths(original);
    expect(photoWidths(written.at(-1) ?? 0)).toEqual(written);
  }
});
