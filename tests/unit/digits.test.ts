import { expect, test } from 'vitest';
import { latinDigits } from '@/lib/digits';

test.each([
  ['٠١٢٣٤٥٦٧٨٩', '0123456789'],
  ['۰۱۲۳۴۵۶۷۸۹', '0123456789'],
  ['١٬٢٣٤٫٥', '1234.5'],
  ['طلب ١٠٤٢ / 1042', 'طلب 1042 / 1042'],
  ['', ''],
])('%s becomes %s', (typed, latin) => {
  expect(latinDigits(typed)).toBe(latin);
});
