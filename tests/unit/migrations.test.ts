import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Those from before the opening run on an empty database. A later one meets real orders (docs/SERVER.md)
const OPENING = '20270102';

test('a change of the tables with more than one step is done whole, or not at all', () => {
  const all = globSync('prisma/migrations/*/migration.sql');
  expect(all).not.toHaveLength(0);
  for (const file of all.filter((file) => (file.split(/[\\/]/)[2] ?? '') > OPENING)) {
    const text = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\/|^--.*$/gm, '')
      .trim();
    const steps = text.split(';').filter((step) => step.trim());
    if (steps.length > 1) expect(text, file).toMatch(/^BEGIN;[\s\S]*COMMIT;$/);
  }
});
