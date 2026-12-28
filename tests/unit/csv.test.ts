import { expect, test } from 'vitest';
import { toCsv } from '@/lib/csv';

test('byte order mark, commas, CRLF, empty cells', () => {
  expect(
    toCsv([
      ['Name', 'Sold'],
      ['علبة الورد', 84],
      [null, -5],
    ]),
  ).toBe('\ufeff"Name","Sold"\r\n"علبة الورد",84\r\n,-5');
});

test('quotes, commas and line breaks stay inside their cell', () => {
  expect(toCsv([['say "hi", now\nplease']])).toBe('\ufeff"say ""hi"", now\nplease"');
});

test.each(['=HYPERLINK("x")', '+971501234567', '-1', '@name', '\tx', '\rx'])('the text %j is no formula', (text) => {
  expect(toCsv([[text]])).toBe(`\ufeff"'${text.replaceAll('"', '""')}"`);
});
