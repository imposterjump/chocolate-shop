import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../../src/generated/prisma/client';

/** The database of the shop that is tested: only for what a page cannot do, such as taking away again what a test has made. */
export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

/** A chocolate of the test's own. Hidden, unless the test says otherwise. */
export function chocolate(data: Partial<Prisma.ProductCreateInput> = {}) {
  const name = `Test ${randomUUID().slice(0, 8)}`;
  const texts = { nameEn: name, nameAr: name, descriptionEn: 'For a test.', descriptionAr: 'للتجربة.' };
  return db.product.create({
    data: { ...texts, slug: name.toLowerCase().replace(' ', '-'), priceFils: 15500, stock: 14, ...data },
  });
}
