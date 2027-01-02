'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { id } from '@/lib/text';
import { db } from '../../db';
import * as items from '../../services/items';
import { teamAction } from '../wire';

const { stagePlace, ItemInput } = items;

/** Also after a refusal: what others have saved meanwhile has to be seen before one decides. */
export const saveItem = teamAction('saveItem', 'owner', ItemInput, async (input, { now }) => {
  const result = await items.saveItem(db, input, now);
  refresh();
  return result;
});

/** Without refresh(): the page that is open would say "not found" before the list appears. */
export const removeItem = teamAction('removeItem', 'owner', z.object({ id }), (input, { now }) =>
  items.removeItem(db, input.id, now),
);

const Restore = z.object({ id, isVisible: z.boolean().default(false), stagePosition: stagePlace.default(null) });
export const restoreItem = teamAction('restoreItem', 'owner', Restore, async (input) => {
  const result = await items.restoreItem(db, input);
  refresh();
  return result;
});
