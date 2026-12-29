import { db } from '@/server/db';

const names = { nameEn: 'LAYL', nameAr: 'ليل', aboutTextEn: '', aboutTextAr: '' };

/** A new database has no settings yet. In the shop `npm run owner:ensure` makes them. */
export const haveSettings = () =>
  db.storeSettings.upsert({
    where: { id: 1 },
    create: { ...names, email: 'shop@example.com', phone: '+97140000000' },
    update: {},
  });
