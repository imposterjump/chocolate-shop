import 'server-only';
import { z } from 'zod';
import { STAGE_PLACES } from '@/lib/limits';
import { ok } from '@/lib/result';
import type { Db } from '../db';

export const itemId = z.string().max(40);
export const stagePlace = z.int().min(1).max(STAGE_PLACES).nullable();

/** Out of the shop. It stays in old orders, and its place on the landing page is free for another one. */
export async function removeItem(db: Db, id: string, now: Date) {
  const data = { archivedAt: now, isVisible: false, stagePosition: null };
  await db.product.updateMany({ where: { id, archivedAt: null }, data });
  return ok(undefined);
}

/**
 * Back again. From the list of what was removed it returns hidden and without a place. "Undo" right after the removal
 * brings back both, the place only if nobody has taken it.
 */
export async function restoreItem(db: Db, item: { id: string; isVisible: boolean; stagePosition: number | null }) {
  const { id, isVisible, stagePosition } = item;
  const isTaken = stagePosition !== null && (await db.product.count({ where: { stagePosition } })) > 0;
  const data = { archivedAt: null, isVisible, stagePosition: isTaken ? null : stagePosition };
  await db.product.updateMany({ where: { id, archivedAt: { not: null } }, data });
  return ok(undefined);
}
