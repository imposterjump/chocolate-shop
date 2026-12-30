'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { ID } from '@/lib/key';
import { Invitation } from '@/lib/settings';
import { db } from '../../db';
import * as team from '../../services/team';
import { teamAction } from '../wire';

export const inviteMember = teamAction('inviteMember', 'owner', Invitation, async (input) => {
  const result = await team.invite(db, input);
  refresh();
  return result;
});

const id = z.string().regex(ID);
const Change = z.strictObject({ id, role: Invitation.shape.role.optional(), banned: z.boolean().optional() });
export const changeMember = teamAction('changeMember', 'owner', Change, async ({ id, ...news }) => {
  const result = await team.changeMember(db, id, news);
  refresh();
  return result;
});

export const takeBack = teamAction('takeBack', 'owner', z.strictObject({ id }), async ({ id }) => {
  const result = await team.takeBack(db, id);
  refresh();
  return result;
});

export const sendLink = teamAction('sendLink', 'owner', z.strictObject({ id }), ({ id }) => team.sendLink(db, id));
