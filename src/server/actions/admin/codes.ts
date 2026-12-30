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
const Given = z.strictObject({ clientId: id, codeId: id });
export const giveCode = teamAction('giveCode', 'owner', Given, async (input) => {
  const result = await codes.giveCode(db, input);
  refresh();
  return result;
});
export const takeCode = teamAction('takeCode', 'owner', Given, async (input) => {
  const result = await codes.takeCode(db, input);
  refresh();
  return result;
});
