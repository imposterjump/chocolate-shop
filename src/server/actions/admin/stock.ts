'use server';

import { refresh } from 'next/cache';
import { db } from '../../db';
import { adjustStock, StockInput } from '../../services/stock';
import { teamAction } from '../wire';

export const saveStock = teamAction('saveStock', 'staff', StockInput, async (input, { now }) => {
  const result = await adjustStock(db, input, now);
  refresh();
  return result;
});
