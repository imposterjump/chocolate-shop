'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { ID } from '@/lib/key';
import { db } from '../../db';
import * as codes from '../../services/codes';
import { teamAction } from '../wire';

export const saveCode = teamAction('saveCode', 'owner', codes.CodeInput, async (input) => {
  const result = await codes.saveCode(db, input);
  refresh();
  return result;
});

const id = z.string().regex(ID);
export const giveCode = teamAction('giveCode', 'owner', z.strictObject({ clientId: id, codeId: id }), async (input) => {
  const result = await codes.giveCode(db, input);
  refresh();
  return result;
});
