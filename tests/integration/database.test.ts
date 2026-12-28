import { afterAll, expect, test } from 'vitest';
import { db } from '@/server/db';

afterAll(() => db.$disconnect());

test('the database refuses negative stock', async () => {
  const product = await db.product.create({
    data: {
      slug: `test-${crypto.randomUUID()}`,
      nameEn: 'Test',
      nameAr: 'اختبار',
      descriptionEn: '-',
      descriptionAr: '-',
      sizes: { create: { nameEn: 'One', nameAr: 'واحدة', priceFils: 100, stock: 1 } },
    },
    include: { sizes: true },
  });
  const id = product.sizes[0]?.id;

  await expect(db.productSize.update({ where: { id }, data: { stock: { decrement: 2 } } })).rejects.toThrow();
  expect((await db.productSize.findUniqueOrThrow({ where: { id } })).stock).toBe(1);

  await db.product.delete({ where: { id: product.id } });
});
