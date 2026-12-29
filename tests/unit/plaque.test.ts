import { describe, expect, test } from 'vitest';
import { plaqueText } from '@/lib/plaque';

describe('the name in chocolate (BR-12)', () => {
  test.each([
    ['stays as it is', "Sara & Omar's, 2026!", "Sara & Omar's, 2026!"],
    ['Arabic with its comma', 'سارة، عمر', 'سارة، عمر'],
    ['no emoji, not even a composed one', 'Sara 👨‍👩‍👧❤️🌙1️⃣', 'Sara 1'],
    ['nothing stays behind where an emoji was', 'Sara 🌙 Omar', 'Sara Omar'],
    ['not even its invisible mark', 'Sara❤️', 'Sara'],
    ['also between Arabic words', 'سارة ❤️ عمر', 'سارة عمر'],
    ['twenty letters without the emoji', 'abcdefghi 🌙 jklmnopqrstu', 'abcdefghi jklmnopqrs'],
    ['no signs of a program', '<b>Sara</b> @#%*"', 'bSarab '],
    ['line breaks and tabs become one space', 'Sara\r\n\tOmar', 'Sara Omar'],
    ['many spaces become one, none at the beginning', '   Sara    Omar', 'Sara Omar'],
    ['the space after a word stays while one types', 'Sara ', 'Sara '],
    ['nothing that turns the direction of writing', '\u202eSara\u200f\u2066', 'Sara'],
    ['twenty letters, not one more', 'abcdefghijklmnopqrstuvwxyz', 'abcdefghijklmnopqrst'],
    ['nothing', '', ''],
  ])('%s', (_, typed, expected) => {
    expect(plaqueText(typed)).toBe(expected);
  });

  test('a letter with vowel marks counts once', () => {
    const marked = 'مُحَمَّدٌ'; // 4 letters, 5 marks
    expect(plaqueText(marked.repeat(5))).toBe(marked.repeat(5));
    expect(plaqueText(marked.repeat(6))).toBe(marked.repeat(5));
  });

  test('a tower of marks is cut down', () => {
    expect(plaqueText(`a${'\u0301'.repeat(500)}b`)).toBe(`a${'\u0301'.repeat(3)}b`);
  });
});
