'use server';

import { refresh } from 'next/cache';
import { db } from '../../db';
import * as codes from '../../services/codes';
import { teamAction } from '../wire';

export const saveCode = teamAction('saveCode', 'owner', codes.CodeInput, async (input) => {
  const result = await codes.saveCode(db, input);
  refresh();
  return result;
});
