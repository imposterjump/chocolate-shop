import 'server-only';
import { db } from '../db';

/** What can go along with a box, such as a ribbon or a card, in the order of the owner. */
export const getExtras = () => db.extra.findMany({ where: { isAvailable: true }, orderBy: { position: 'asc' } });
