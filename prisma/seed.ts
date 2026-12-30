import { readFile } from 'node:fs/promises';
import { env } from '@/lib/env';
import { db } from '@/server/db';
import { savePhoto } from '@/server/services/photos';
import { storage } from '@/server/storage';
import { ALLERGENS, BRANCHES, CLIENTS, CODES, ITEMS, PHOTOS, SHELF_LIFE_WEEKS } from './sample-data';
import { addOrders } from './sample-orders';

// Fills the shop with samples to try things out. Safe to run again: it only adds what is missing.

if (env.APP_ENV === 'production') {
  console.error('This is the real shop. Samples do not belong here.');
  process.exit(1);
}

const DAY = 24 * 60 * 60 * 1000;
const added = { items: 0, photos: 0, codes: 0, clients: 0, branches: 0, orders: 0 };

for (const { photos, daysOnline, ...item } of ITEMS) {
  const online = new Date(Date.now() - daysOnline * DAY);
  let product = await db.product.findUnique({ where: { slug: item.slug }, include: { images: true } });
  if (!product) {
    product = await db.product.create({
      data: {
        ...item,
        allergens: [...ALLERGENS],
        shelfLifeWeeks: SHELF_LIFE_WEEKS,
        isVisible: true,
        publishedAt: online,
        createdAt: online,
      },
      include: { images: true },
    });
    added.items++;
  }

  for (const [position, name] of photos.entries()) {
    const image = product.images.find((one) => one.position === position);
    if (image && (await storage.get(`${image.key}/${image.width}.avif`))) continue;
    if (image) await db.productImage.delete({ where: { id: image.id } }); // somebody deleted the folder with the files

    const saved = await savePhoto(db, await readFile(`prisma/photos/${name}.webp`));
    if (!saved.ok) throw new Error(`The sample photo "${name}" was refused.`);
    const { en: altEn, ar: altAr } = PHOTOS[name];
    await db.productImage.update({
      where: { id: saved.data.id },
      data: { productId: product.id, position, altEn, altAr },
    });
    added.photos++;
  }
}

for (const code of CODES) {
  if (await db.discountCode.findUnique({ where: { code: code.code } })) continue;
  await db.discountCode.create({ data: code });
  added.codes++;
}

for (const { nameEn, nameAr, ...client } of CLIENTS) {
  if (await db.customer.findUnique({ where: { email: client.email } })) continue;
  const isOmar = client.email === 'omar@example.com';
  await db.customer.create({
    data: {
      ...client,
      name: client.locale === 'ar' ? nameAr : nameEn,
      codes: isOmar ? { create: { discountCode: { connect: { code: 'EVENING25' } } } } : undefined,
    },
  });
  added.clients++;
}

if ((await db.branch.count()) === 0) {
  const { count } = await db.branch.createMany({ data: BRANCHES.map((branch, position) => ({ ...branch, position })) });
  added.branches = count;
}

// Last, they need all of the others. If this breaks halfway, the rest is never added: only db:reset begins anew
if ((await db.order.count()) === 0) {
  added.orders = await addOrders(new Date());
  // Everybody came with their first order. Otherwise the dashboard would call all of them new
  await db.$executeRaw`UPDATE "Customer" SET "createdAt" = came
    FROM (SELECT "customerId", min("placedAt") AS came FROM "Order" GROUP BY "customerId") first
    WHERE id = "customerId"`;
}

const report = Object.entries(added).flatMap(([what, count]) => (count > 0 ? `${count} ${what}` : []));
console.log(report.length > 0 ? `Added ${report.join(', ')}.` : 'Nothing to add, everything is there.');
await db.$disconnect();
