import { env } from '@/lib/env';
import { auth } from '@/server/auth';
import { db } from '@/server/db';

// Safe to run at every start: it only adds what is missing. The owner changes these values in the admin.
await db.storeSettings.upsert({
  where: { id: 1 },
  update: {},
  create: {
    nameEn: 'LAYL',
    nameAr: 'ليل',
    email: 'hello@example.com',
    // Invented, and nobody can have it. The real ones come before opening (P7-05)
    phone: '+97140000000',
    whatsapp: '+97140000000',
    aboutTextEn: 'We make chocolate by hand, in small batches, in Dubai.',
    aboutTextAr: 'نصنع الشوكولاتة يدويًا بكميات صغيرة في دبي.',
    emirates: ['DUBAI', 'SHARJAH', 'AJMAN'],
  },
});

if ((await db.timeWindow.count()) === 0) {
  const starts = [10, 13, 16, 19]; // 10 am to 10 pm in four parts
  await db.timeWindow.createMany({
    data: starts.map((hour) => ({ startMinute: hour * 60, endMinute: (hour + 3) * 60, maxOrders: 12 })),
  });
}

if ((await db.extra.count()) === 0) {
  await db.extra.createMany({
    data: [
      { nameEn: 'Gift ribbon', nameAr: 'شريط هدية', priceFils: 1000, position: 0 },
      {
        nameEn: 'Greeting card',
        nameAr: 'بطاقة تهنئة',
        priceFils: 800,
        promptEn: 'What should the card say?',
        promptAr: 'ماذا نكتب على البطاقة؟',
        position: 1,
      },
    ],
  });
}

if ((await db.user.count({ where: { role: 'owner' } })) > 0) {
  console.log('There is an owner already.');
} else if (env.OWNER_EMAIL && env.OWNER_PASSWORD) {
  await auth.api.createUser({
    body: {
      email: env.OWNER_EMAIL,
      name: 'Owner',
      password: env.OWNER_PASSWORD,
      role: 'owner',
      data: { emailVerified: true },
    },
  });
  console.log('Owner created. Remove OWNER_PASSWORD from the environment now.');
} else {
  console.error('There is no owner yet. Set OWNER_EMAIL and OWNER_PASSWORD.');
  process.exitCode = 1;
}

await db.$disconnect();
