import { readFileSync } from 'node:fs';
import { createTranslator } from 'next-intl';
import { describe, expect, test } from 'vitest';
import { AREAS } from '@/i18n/areas';

type Tree = { [key: string]: string | Tree };

const flat = (tree: Tree, path = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[path + key, value] as [string, string]] : flat(value, `${path}${key}.`),
  );
const read = (language: string, area: string) =>
  new Map(flat(JSON.parse(readFileSync(`messages/${language}/${area}.json`, 'utf8'))));
const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort();

const tags = (text: string) => [...text.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort();

describe.each(AREAS)('%s', (area) => {
  const en = read('en', area);
  const ar = read('ar', area);

  test('every text exists in both languages', () => {
    expect([...ar.keys()].sort()).toEqual([...en.keys()].sort());
    for (const [key, text] of [...en, ...ar]) expect(text.trim(), key).not.toBe('');
  });

  test('both languages use the same placeholders', () => {
    for (const [key, text] of en) expect(argumentsOf(ar.get(key) ?? ''), key).toEqual(argumentsOf(text));
  });

  test('both languages use the same tags', () => {
    for (const [key, text] of en) expect(tags(ar.get(key) ?? ''), key).toEqual(tags(text));
  });

  test.each([
    ['en', en],
    ['ar', ar],
  ] as const)('every text can be shown, with Latin digits: %s', (locale, texts) => {
    const messages = JSON.parse(readFileSync(`messages/${locale}/${area}.json`, 'utf8'));
    const t = createTranslator({
      locale,
      messages,
      onError: (error) => {
        throw error;
      },
    });
    for (const [key, text] of texts) {
      const values = Object.fromEntries(argumentsOf(text).map((name) => [name, 3]));
      const marks = Object.fromEntries(tags(text).map((tag) => [tag.replace(/[</>]/g, ''), () => 'x']));
      expect(t.markup(key as never, { ...values, ...marks } as never), key).not.toMatch(/[٠-٩]|undefined/);
    }
  });

  test('Arabic plurals have all six forms', () => {
    for (const [key, text] of ar) {
      if (!text.includes(', plural,')) continue;
      for (const form of ['zero', 'one', 'two', 'few', 'many', 'other'])
        expect(text, key).toMatch(new RegExp(`\\b${form} \\{`));
    }
  });
});

/** Names of the values a text needs. The words inside plural branches are not names. */
function argumentsOf(text: string) {
  return placeholders(text.replace(/(?:\b(?:zero|one|two|few|many|other)|=\d+) \{[^{}]*\}/g, ''));
}
