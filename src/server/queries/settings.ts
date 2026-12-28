import 'server-only';
import { cache } from 'react';
import { db } from '../db';

/** The one row with everything the owner can set. However many parts of a page need it, the database is asked once. */
export const getSettings = cache(() => db.storeSettings.findUniqueOrThrow({ where: { id: 1 } }));
