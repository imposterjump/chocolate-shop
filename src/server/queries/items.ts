import 'server-only';
import { db } from '../db';

export const countItems = () => db.product.count({ where: { isVisible: true, archivedAt: null } });
