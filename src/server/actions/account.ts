'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { Me } from '@/lib/order-schema';
import { ok } from '@/lib/result';
import { db } from '../db';
import * as customers from '../services/customers';
import { customerAction } from './wire';

export const saveDetails = customerAction('saveDetails', Me, async (input, { user }) => {
  await customers.linkCustomer(db, user.id, input.locale); // if that has failed when they signed in
  await customers.saveDetails(db, user.id, input);
  refresh(); // the name stands at the top of every page
  return ok(undefined);
});

export const deleteAccount = customerAction('deleteAccount', z.strictObject({}), async (_, { user }) => {
  await customers.deleteAccount(db, user.id);
  return ok(undefined);
});
