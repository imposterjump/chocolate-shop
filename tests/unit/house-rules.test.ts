import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

/**
 * Rules the linter does not know. Each one was decided on purpose, see docs/DESIGN.md and docs/ARCHITECTURE.md.
 * A real exception gets the comment "rule-ok: <reason>" on the same line.
 */
const RULES = [
  {
    why: 'Left and right are wrong in Arabic. Use start and end: ms- me- ps- pe- start- end- text-start',
    pattern:
      /(?<![\w-])-?(?:[mp][lr]|scroll-[mp][lr]|left|right|inset-[xy]?-?(?:left|right)|border-[lr]|rounded-[lr])-(?:\[|\d|px|auto|full)|\btext-(?:left|right)\b|(?:margin|padding|border)-(?:left|right)\s*:|(?:^|[\s;{])(?:left|right)\s*:/,
    files: /\.(tsx|css)$/,
  },
  {
    why: 'No pills and no circles around numbers. Corners are square',
    pattern: /\brounded-(?:sm|md|lg|xl|\dxl|full)\b|border-radius\s*:/,
    files: /\.(tsx|css)$/,
  },
  {
    why: 'Colours come from the tokens in globals.css',
    pattern:
      /#[0-9a-f]{3,8}\b|\brgba?\(|\b(?:bg|text|border|fill|stroke)-(?:red|orange|amber|yellow|green|teal|blue|indigo|purple|pink|rose|gray|zinc|neutral|stone|slate)-\d/i,
    files: /^src\/(?:app|components)\/.*\.tsx$/,
  },
  {
    why: 'NEXT_PUBLIC_ values are fixed at build time. Pass them from a server component',
    pattern: /NEXT_PUBLIC_/,
    files: /./,
  },
  {
    why: 'What a browser can call lives in server/actions. The access test looks at the admin ones there',
    pattern: /^\s*['"]use server['"]/,
    files: /^src\/(?!server\/actions\/)/,
  },
];

test.each(RULES)('$why', ({ pattern, files }) => {
  const found = globSync('src/**/*.{ts,tsx,css}')
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => files.test(file) && !file.startsWith('src/generated/'))
    .flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, at: `${file}:${i + 1}` }))
        .filter(({ line }) => pattern.test(line) && !line.includes('rule-ok:'))
        .map(({ line, at }) => `${at}  ${line.trim()}`),
    );
  expect(found).toEqual([]);
});

// Next.js builds these files once, without settings: the shop would stay closed to search engines and keep an old name
test('files made from settings are made anew for everybody who asks', () => {
  const files = globSync('src/app/**/{manifest,robots,sitemap,opengraph-image}.ts');
  expect(files).toHaveLength(5);
  for (const file of files)
    expect(readFileSync(file, 'utf8'), file).toMatch(/^export const dynamic = 'force-dynamic';/m);
});

// Tailwind mixes two of the same name without a word, and each page changes the other
test('every @utility has a name of its own', () => {
  const names = globSync('src/**/*.css').flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/^@utility ([\w-]+)/gm)].map(([, name]) => name),
  );
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
