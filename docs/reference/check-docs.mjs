// Checks the documents: links that lead nowhere, requirement IDs that do not exist, requirements without a task,
// tasks without a section in docs/phases, task IDs and text keys that do not exist.
//
//   node docs/reference/check-docs.mjs
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const files = [...['CLAUDE.md', 'PRODUCT.md'].filter((f) => existsSync(resolve(root, f))), ...globSync('docs/**/*.md', { cwd: root })]
  .filter((f) => !f.includes('node_modules'))
  .map((f) => resolve(root, f));
const read = (file) => readFileSync(file, 'utf8').replace(/\r/g, '');
const short = (file) => relative(root, file).replaceAll('\\', '/');
const problems = [];

/** The address GitHub gives a heading. */
const slug = (heading) =>
  heading.replace(/`/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const anchors = (file) => {
  const seen = {};
  return new Set(
    [...read(file).replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#{1,6} (.+)$/gm)].map(([, text]) => {
      const base = slug(text);
      const n = seen[base] ?? 0;
      seen[base] = n + 1;
      return n ? `${base}-${n}` : base;
    }),
  );
};

let links = 0;
for (const file of files) {
  const text = read(file).replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');
  for (const [, target] of text.matchAll(/\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g)) {
    if (/^(https?|mailto):/.test(target)) continue;
    links++;
    const [path, anchor] = target.split('#');
    const goal = path ? resolve(dirname(file), decodeURIComponent(path)) : file;
    if (!existsSync(goal)) problems.push(`${short(file)}: ${target} does not exist`);
    else if (anchor && goal.endsWith('.md') && !anchors(goal).has(anchor)) problems.push(`${short(file)}: ${target} has no such heading`);
  }
}

/** Understands "FR-ITM-01 to 10", "BR-01, 14, 21" and the same with backticks. */
function ids(text) {
  const found = [];
  for (const [, prefix, first, rest] of text.replace(/`/g, '').matchAll(/\b(BR|FR-[A-Z]{3}|NFR-[A-Z0-9]{2,3})-(\d\d)((?:\s*(?:,|to|and)\s*\d\d(?!\d))*)/g)) {
    found.push(`${prefix}-${first}`);
    let last = Number(first);
    for (const [, how, number] of rest.matchAll(/(,|to|and)\s*(\d\d)/g)) {
      const start = how === 'to' ? last + 1 : Number(number);
      for (let n = start; n <= Number(number); n++) found.push(`${prefix}-${String(n).padStart(2, '0')}`);
      last = Number(number);
    }
  }
  return found;
}

const requirements = new Map(); // id -> priority
for (const [, id, , priority] of read(resolve(root, 'docs/REQUIREMENTS.md')).matchAll(/^\| ((BR|FR-[A-Z]{3}|NFR-[A-Z0-9]{2,3})-\d\d) \| (?:([MSC]) \|)?/gm)) {
  if (requirements.has(id)) problems.push(`REQUIREMENTS.md: ${id} exists twice`);
  requirements.set(id, priority ?? 'M');
}
for (const file of files) for (const id of ids(read(file))) if (!requirements.has(id)) problems.push(`${short(file)}: ${id} does not exist`);

const tasks = [...read(resolve(root, 'docs/PHASES.md')).matchAll(/^\| \[[ x~!]\] \| (P\d[A-C]?-\d\d) \|(.*)$/gm)];
const taskIds = tasks.map((t) => t[1]);
for (const id of new Set(taskIds.filter((id, i) => taskIds.indexOf(id) !== i))) problems.push(`PHASES.md: task ${id} exists twice`);
const covered = new Set(tasks.flatMap((t) => ids(t[2])));
const missing = [...requirements].filter(([id, priority]) => priority !== 'C' && !covered.has(id)).map(([id]) => id);
if (missing.length) problems.push(`No task in PHASES.md covers: ${missing.join(', ')}`);

// Every task has exactly one section "### P2A-01 ..." in its phase file, and every ID that is mentioned exists.
const sections = globSync('docs/phases/*.md', { cwd: root }).flatMap((f) => [...read(resolve(root, f)).matchAll(/^### (P\d[A-C]?-\d\d) /gm)].map((m) => m[1]));
for (const id of taskIds) if (sections.filter((s) => s === id).length !== 1) problems.push(`docs/phases: ${id} needs exactly one section`);
for (const id of sections) if (!taskIds.includes(id)) problems.push(`PHASES.md: ${id} is missing in the list`);
for (const file of files)
  for (const [id] of read(file).matchAll(/\bP\d[A-C]?-\d\d\b/g)) if (!taskIds.includes(id)) problems.push(`${short(file)}: task ${id} does not exist`);

// Text keys such as `cart.toFree` or `home.who.*` exist in messages/en.
const texts = ['messages/en', 'docs/reference/starter/messages/en'].map((f) => resolve(root, f)).find((f) => existsSync(f));
const areas = Object.fromEntries(globSync('*.json', { cwd: texts }).map((f) => [f.slice(0, -5), JSON.parse(read(resolve(texts, f)))]));
for (const file of files)
  for (const [, area, path] of read(file).replace(/^```[\s\S]*?^```/gm, '').matchAll(/`([a-z]+)\.([A-Za-z_]+(?:\.[A-Za-z_]+)*)(?:\.?\*)?`/g)) {
    if (!areas[area] || /^(ts|tsx|js|mjs|json|md|css|webp)$/.test(path)) continue;
    const parts = path.split('.');
    const last = parts.pop();
    const parent = parts.reduce((o, k) => o?.[k], areas[area]);
    if (!parent || !Object.keys(parent).some((k) => k.startsWith(last))) problems.push(`${short(file)}: the text ${area}.${path} does not exist`);
  }

console.log(`${files.length} documents, ${links} links, ${requirements.size} requirements, ${tasks.length} tasks`);
console.log(problems.length ? `\n${[...new Set(problems)].join('\n')}` : 'Everything fits together.');
process.exitCode = problems.length ? 1 : 0;
