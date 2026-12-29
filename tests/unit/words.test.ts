import { expect, test } from 'vitest';
import { firstName, joinWords, listWords } from '@/lib/words';

test('words become a list as one says it, in both languages', () => {
  expect(listWords(['Name', 'Price'], 'en')).toBe('Name, Price');
  expect(listWords(['الاسم', 'السعر'], 'ar')).toBe('الاسم، السعر');
  expect(joinWords(['Dubai', 'Sharjah', 'Ajman'], 'en')).toBe('Dubai, Sharjah and Ajman');
  expect(joinWords(['دبي', 'الشارقة', 'عجمان'], 'ar')).toBe('دبي والشارقة وعجمان');
  expect(joinWords(['Dubai'], 'en')).toBe('Dubai');
});

test('the first name, as somebody would be spoken to', () => {
  expect(firstName('Sara Ahmed')).toBe('Sara');
  expect(firstName('  سارة أحمد ')).toBe('سارة');
  expect(firstName('عبد الله أحمد')).toBe('عبد الله');
  expect(firstName('أبو بكر سالم')).toBe('أبو بكر');
  expect(firstName('Abdul Rahman Khan')).toBe('Abdul Rahman');
  expect(firstName('Abd Al Rahman Ali')).toBe('Abd Al Rahman');
  expect(firstName('Dr. Sara Ahmed')).toBe('Dr. Sara');
  expect(firstName('د. سارة أحمد')).toBe('د. سارة');
  expect(firstName('Umma Khan')).toBe('Umma');
  expect(firstName('عبدالله')).toBe('عبدالله');
});
