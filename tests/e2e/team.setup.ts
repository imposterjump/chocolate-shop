import { expect, test as setup } from '@playwright/test';
import { account, type Role, stateOf, visitor } from './team';

// Runs once before all others. The owner is the one from .env, who invites the other two
setup('an owner, somebody of the staff and a customer sign in', async ({ playwright, baseURL }) => {
  const signIn = async (role: Role, person: { email?: string; password?: string }) => {
    const somebody = await visitor(playwright.request, baseURL);
    const answer = await somebody.post('/api/auth/sign-in/email', { data: person });
    expect(answer.status(), `${role} signs in`).toBe(200);
    await somebody.storageState({ path: stateOf(role) });
    return somebody;
  };
  const owner = await signIn('owner', { email: process.env.OWNER_EMAIL, password: process.env.OWNER_PASSWORD });
  for (const role of ['staff', 'customer'] as const) await signIn(role, await account(owner, role, role));
});
