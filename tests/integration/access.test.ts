import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { ok } from '@/lib/result';
import { teamAction } from '@/server/actions/wire';
import { db } from '@/server/db';
import { log, traceOf } from '@/server/log';
import { currentUser, requireRole } from '@/server/session';
import { invite, password, removePeople, signIn } from './people';

// Who may do what, with real sessions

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
