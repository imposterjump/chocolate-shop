import { expect, test } from 'vitest';
import { joinWords } from '@/lib/words';

test('words become a list as one says it, in both languages', () => {
  expect(joinWords(['Dubai', 'Sharjah', 'Ajman'], 'en')).toBe('Dubai, Sharjah and Ajman');
  expect(joinWords(['دبي', 'الشارقة', 'عجمان'], 'ar')).toBe('دبي والشارقة وعجمان');
  expect(joinWords(['Dubai'], 'en')).toBe('Dubai');
});
