import { expect, test } from 'vitest';
import { isUaeMobile, readPhone, showPhone } from '@/lib/phone';

test.each([
  '050 123 4567',
  '501234567',
  '971501234567',
  '00971 50 123 4567',
  '+971-50-123-4567',
  '+971 (0)50 123 4567',
  '٠٥٠١٢٣٤٥٦٧',
  '\u202a+971 50 123 4567\u202c', // copied from WhatsApp
  '\u200e050\u2011123\u20114567',
])('%s is a UAE mobile', (typed) => {
  expect(readPhone(typed)).toBe('+971501234567');
});

test.each([
  ['+44 7911 123456', '+447911123456'],
  ['0044 7911 123456', '+447911123456'],
  ['+44 (0)7911 123456', '+447911123456'],
  ['+971 4 123 4567', '+97141234567'], // the shop's own landline
  ['+971 (0)4 123 4567', '+97141234567'],
  ['+12345678', '+12345678'], // the shortest, 8 digits
  ['+123456789012345', '+123456789012345'], // the longest, 15 digits
])('%s is another number', (typed, stored) => {
  expect(readPhone(typed)).toBe(stored);
});

test.each([
  '',
  '12345',
  '+971 4 123',
  '+971 4 123 456', // long enough for another country, too short for the UAE
  '+971 04 123 4567', // a zero too many
  '+971 50 123 456', // one digit is missing
  '+971 50 123 45678',
  '050 123 456',
  '04 123 4567', // a landline needs its country code
  '+1234567', // 7 digits
  '+1234567890123456', // 16 digits
  '+0501234567',
  '050 123 4567 or 055',
])('"%s" is not a phone number', (typed) => {
  expect(readPhone(typed)).toBeNull();
});

test('only +9715 and eight digits is a UAE mobile (BR-14)', () => {
  expect(['+971501234567', '+97141234567', '+447911123456', '0501234567'].map(isUaeMobile)).toEqual([
    true,
    false,
    false,
    false,
  ]);
});

test('numbers of the UAE are shown in groups, others as they are', () => {
  expect(showPhone('+971501234567')).toBe('+971 50 123 4567');
  expect(showPhone('+97141234567')).toBe('+971 4 123 4567');
  expect(showPhone('+447911123456')).toBe('+447911123456');
});
