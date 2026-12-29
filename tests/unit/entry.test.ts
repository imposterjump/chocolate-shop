import { expect, test } from 'vitest';
import { isInAppBrowser } from '@/lib/in-app-browser';
import { safeNext } from '@/lib/next';
import { shorten } from '@/lib/words';

test.each(['/', '/checkout', '/account?show=20', '/shop/the-rose-box#all', '/orders/a_b-c'])('%s is ours', (next) => {
  expect(safeNext(next)).toBe(next);
});

const FOREIGN = ['https://evil.example', '//evil.example', '/\\evil.example', '\\/evil.example', '%2F%2Fevil.example'];
const SHORTENED = [
  '/..//evil.example',
  '/%2e%2e//evil.example',
  '/a/..//evil.example',
  '/.//evil.example',
  '/a//evil.example',
];
const BROKEN = ['', 'checkout', 'javascript:alert(1)', '/\n/evil.example', '/\t/evil.example', '/a\\b', ' /a'];
test.each([...FOREIGN, ...SHORTENED, ...BROKEN, undefined, ['/a', '/b'], new File([], 'a')])(
  '%j leads to the start',
  (next) => {
    expect(safeNext(next)).toBe('/');
  },
);

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; SM-S931B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0';
test.each([
  `${IPHONE} Mobile/15E148 Instagram 360.0.0.25.86 (iPhone17,1; iOS 19_0; en_AE)`,
  `${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.30;FBBV/1]`,
  `${ANDROID} Chrome/145.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.30;]`,
  `${IPHONE} Mobile/15E148 musical_ly_38.0.0 JsSdk/2.0 BytedanceWebview/d8a21c6`,
  `${IPHONE} Mobile/15E148 Snapchat/13.0`,
])('%s opens links in a window of its own', (userAgent) => {
  expect(isInAppBrowser(userAgent)).toBe(true);
});
test.each([
  `${IPHONE} Version/19.0 Mobile/15E148 Safari/604.1`,
  `${IPHONE} CriOS/145.0 Mobile/15E148 Safari/604.1`,
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 16; SAMSUNG SM-S931B) AppleWebKit/537.36 SamsungBrowser/29.0 Chrome/140.0 Safari/537.36',
  null,
])('%s can sign in', (userAgent) => {
  expect(isInAppBrowser(userAgent)).toBe(false);
});

test('a long name is cut between its letters', () => {
  expect(shorten('Omar', 12)).toBe('Omar');
  expect(shorten('Maximilianeus', 12)).toBe('Maximilianeu…');
  expect(shorten('مُحَمَّد', 5)).toBe('مُحَمَّد'); // four letters with their marks
});
