import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// What stands on the cards of the dashboard and is not a text. Texts are measured in the browser, by axe

const [light = '', dark = ''] = readFileSync('src/app/globals.css', 'utf8').split('[data-theme="dark"] {');

/** How bright a colour is, as WCAG counts it, and how much two of them differ. */
function brightness(colour: string) {
  const parts = [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16) / 255);
  const [red = 0, green = 0, blue = 0] = parts.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
function contrast(one: string, other: string) {
  const [more = 0, less = 0] = [one, other].map(brightness).toSorted((a, b) => b - a);
  return (more + 0.05) / (less + 0.05);
}

test.each([
  ['light', light],
  ['dark', dark],
])('bars and pieces can be seen on a card and told from each other, %s', (_, mode) => {
  const colour = (name: string) => mode.match(`--${name}: (#\\w{6});`)?.[1] ?? '';
  for (const name of ['chart', 'field', 'step-2', 'step-3', 'step-4'])
    expect(contrast(colour(name), colour('tile')), name).toBeGreaterThan(3);
  expect(contrast(colour('step-1'), colour('tile'))).toBeGreaterThan(2); // the palest, with its name and number below it
  for (const n of [1, 2, 3])
    expect(contrast(colour(`step-${n}`), colour(`step-${n + 1}`)), `step ${n}`).toBeGreaterThan(1.6);
});
