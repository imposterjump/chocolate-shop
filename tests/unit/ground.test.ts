import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { coloursOf, GROUNDS } from '@/lib/ground/colours';
import { FRAGMENT } from '@/lib/ground/shader';

// The look is approved. Whoever changes the liquid by accident hears about it here.
const preview = readFileSync('docs/design/preview.html', 'utf8');

test('the shader is the one of the approved preview', () => {
  expect(preview).toContain(`const FS=\`${FRAGMENT}\`;`);
});

test.each(['light', 'dark'] as const)('the colours of %s mode are the approved ones', (theme) => {
  const { ribbon, film, ...grounds } = GROUNDS[theme];
  const line = preview.split('\n').find((text) => text.startsWith(` ${theme}:{rib:${ribbon},`)) ?? '';
  expect(/film:\[([^\]]+)\]/.exec(line)?.[1]?.split(',').map(Number)).toEqual(film);
  for (const [name, colours] of Object.entries(grounds)) {
    expect(line).toContain(`${name.toLowerCase()}:['${colours.join("','")}']`);
  }
});

test('the still gradients are the approved ones', () => {
  const css = readFileSync('src/app/stage.css', 'utf8');
  const found = [...css.matchAll(/--g[12]: (#\w+)/g)].map(([, colour]) => colour);
  const wanted = [...preview.matchAll(/\[data-g[^\]]*\]\{--g1:(#\w+);--g2:(#\w+)\}/g)].flatMap(([, g1, g2]) => [
    g1,
    g2,
  ]);
  expect(found).toEqual(wanted);
  expect(found).toHaveLength(16);
});

test('without a ribbon its two colours are the body', () => {
  const dark = coloursOf('dark', 'PLAIN');
  expect(dark).toHaveLength(18);
  expect(dark.slice(12, 15)).toEqual(dark.slice(3, 6));
  expect(dark.slice(15, 18)).toEqual(dark.slice(3, 6));
  expect(coloursOf('light', 'PLAIN').slice(0, 3)).toEqual([0xea / 255, 0xd6 / 255, 0xbd / 255]);
});
