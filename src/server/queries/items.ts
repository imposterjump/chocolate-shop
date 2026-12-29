import 'server-only';
import { db } from '../db';
import { cover, inOrder } from './shop';

/** Every chocolate there is. */
export const listItems = () => db.product.findMany({ orderBy: inOrder, include: { images: cover } });
