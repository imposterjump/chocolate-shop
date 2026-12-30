import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { ok } from '@/lib/result';
import { teamAction } from '@/server/actions/wire';
import { db } from '@/server/db';
import { log, traceOf } from '@/server/log';
import { currentUser, requireRole } from '@/server/session';
import { invite, password, removePeople, signIn } from './people';

// Who may do what, with real sessions. New pages and actions are found by themselves
const PAGES = import.meta.glob<string>('../../src/app/*/admin/**/page.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const TEXTS = import.meta.glob<string>('../../src/server/actions/admin/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const ACTIONS = import.meta.glob<Record<string, (input?: never) => Promise<unknown>>>(
  '../../src/server/actions/admin/**/*.ts',
);
/** What is open to whom. Everything else belongs to the owner: to open something up is a decision that is made here. */
const PAGES_FOR_EVERYBODY = ['/forgot', '/login', '/reset'];
const PAGES_FOR_STAFF = ['', '/[...rest]', '/orders', '/orders/[number]', '/orders/prepare', '/settings/me', '/stock'];
const ACTIONS_FOR_STAFF = [
  'addDevice',
  'addNote',
  'editOrder',
  'moveOrder',
  'removeDevice',
  'saveStock',
  'sendMessage',
];

let cookie = '';
vi.mock('next/headers', () => ({ headers: async () => new Headers({ cookie }) }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

const cookies = { nobody: '', customer: '', staff: '', owner: '' };
beforeAll(async () => {
  await removePeople();
  for (const role of ['customer', 'staff', 'owner'] as const) {
    await invite(`${role}@test.example`, role, password);
    cookies[role] = (await signIn(`${role}@test.example`)).cookie;
  }
});
beforeEach(() => {
  cookie = '';
});
afterAll(async () => {
  await removePeople();
  await db.$disconnect();
});

test("a page of the admin sends strangers and customers to the sign-in, and staff away from what is the owner's", async () => {
  const LOGIN = { digest: expect.stringContaining('/en/admin/login') };
  for (cookie of [cookies.nobody, cookies.customer]) {
    await expect(requireRole('staff')).rejects.toMatchObject(LOGIN);
    await expect(requireRole('owner')).rejects.toMatchObject(LOGIN);
  }
  cookie = cookies.staff;
  expect(await requireRole('staff')).toMatchObject({ role: 'staff', email: 'staff@test.example' });
  await expect(requireRole('owner')).rejects.toMatchObject({ digest: expect.stringContaining('404') });
  cookie = cookies.owner;
  expect(await requireRole('staff')).toMatchObject({ role: 'owner' });
  expect(await requireRole('owner')).toMatchObject({ role: 'owner' });
});

test('a new role and a switched-off account count at once, for whoever is signed in already', async () => {
  cookie = cookies.staff;
  const change = (data: object) => db.user.update({ where: { email: 'staff@test.example' }, data });
  await change({ role: 'owner' });
  expect(await currentUser()).toMatchObject({ role: 'owner' });
  await change({ role: 'staff', banned: true });
  expect(await currentUser()).toBeNull();
  await change({ banned: false });
  expect(await currentUser()).toMatchObject({ role: 'staff' });
});

const Input = z.object({ name: z.string(), count: z.number().int() });

test('an action refuses before it reads anything, then names the first wrong field', async () => {
  const work = vi.fn(async ({ count }: z.output<typeof Input>) => ok(count + 1));
  const parse = vi.spyOn(Input, 'safeParse');
  const forStaff = teamAction('forStaff', 'staff', Input, work);
  const forOwner = teamAction('forOwner', 'owner', Input, work);

  const REFUSED = { ok: false, error: { code: 'NOT_ALLOWED' } };
  for (cookie of [cookies.nobody, cookies.customer]) expect(await forStaff({} as never)).toEqual(REFUSED);
  cookie = cookies.staff;
  expect(await forOwner({} as never)).toEqual(REFUSED);
  expect(parse).not.toHaveBeenCalled();

  expect(await forStaff({ name: 'Rose', count: 1.5 })).toEqual({
    ok: false,
    error: { code: 'VALIDATION', field: 'count' },
  });
  expect(work).not.toHaveBeenCalled();
  expect(await forStaff({ name: 'Rose', count: 4 })).toEqual({ ok: true, data: 5 });
  expect(work.mock.lastCall).toMatchObject([{ count: 4 }, { user: { role: 'staff' }, now: expect.any(Date) }]);
});

test('what breaks is answered in plain words, and nothing that was typed gets into the log', async () => {
  cookie = cookies.staff;
  const error = vi.spyOn(log, 'error').mockImplementation(() => {});
  // Prisma writes everything it was given into the message of such an error
  const breaks = teamAction('saveClient', 'staff', Input, async ({ name, count }) =>
    ok(await db.customer.create({ data: { name, email: count as never, phone: '+971501234567' } })),
  );
  expect(await breaks({ name: 'Sara Khan', count: 1 })).toEqual({ ok: false, error: { code: 'UNKNOWN' } });
  const written = JSON.stringify(error.mock.lastCall);
  expect(written).toContain('saveClient');
  expect(written).toContain('PrismaClientValidationError');
  expect(written).toMatch(/Expected String, provided Int/);
  expect(written).not.toMatch(/Sara|971501234567/);

  const refused = new Error('All recipients were rejected: 550 5.1.1 <sara@test.example>: User unknown');
  expect(traceOf(refused).reason).toBe('All recipients were rejected: 550 5.1.1 … User unknown');
});

test('every page of the admin begins with the question who somebody is', () => {
  const ASKS =
    /^export default async function \w+\([\s\S]*?\) \{\n {2}(?:const .+ = )?await requireRole\('(staff|owner)'\);/m;
  const open: Record<string, string[]> = { everybody: [], staff: [], owner: [] };
  for (const [file, text] of Object.entries(PAGES)) {
    const address = file.replace(/^.*\/admin(?=\/)|\/\([\w-]+\)|\/page\.tsx$/g, '');
    open[ASKS.exec(text)?.[1] ?? 'everybody']?.push(address);
  }
  expect(open.everybody?.sort()).toEqual(PAGES_FOR_EVERYBODY);
  expect(open.staff?.sort()).toEqual(PAGES_FOR_STAFF);
  expect(open.owner).toContain('/items');
});

test('every action of the admin is built with teamAction, under its own name', () => {
  expect(Object.keys(TEXTS)).not.toEqual([]);
  for (const [file, text] of Object.entries(TEXTS)) {
    const built = text.match(/^export const (\w+) = teamAction\(\s*'\1',/gm) ?? [];
    expect(built.length, file).toBeGreaterThan(0);
    expect(text.match(/^export /gm), file).toHaveLength(built.length);
  }
});

test('no action answers somebody who may not', async () => {
  for (const [file, open] of Object.entries(ACTIONS)) {
    for (const [name, action] of Object.entries(await open())) {
      const answers: Record<string, unknown> = {};
      for (const role of ['nobody', 'customer', 'staff', 'owner'] as const) {
        cookie = cookies[role];
        answers[role] = await action();
      }
      const refused = { ok: false, error: { code: 'NOT_ALLOWED' } };
      const read = { ok: false, error: { code: 'VALIDATION' } };
      expect(answers, `${file} ${name}`).toMatchObject({
        nobody: refused,
        customer: refused,
        staff: ACTIONS_FOR_STAFF.includes(name) ? read : refused,
        owner: read,
      });
    }
  }
});
