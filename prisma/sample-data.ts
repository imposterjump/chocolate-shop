// The sample shop: six chocolates, three codes, six clients. Names, texts and prices are placeholders until the client
// sends the real range. Used by prisma/seed.ts (Phase 0) and by the sample orders (Phase 3). Money is in fils.

const BOX_SIZES = [
  { nameEn: '9 pieces', nameAr: '9 حبات', priceFils: 9500 },
  { nameEn: '16 pieces', nameAr: '16 حبة', priceFils: 16500 },
  { nameEn: '25 pieces', nameAr: '25 حبة', priceFils: 24000 },
];
const SMALL_SIZES = [
  { nameEn: '6 pieces', nameAr: '6 حبات', priceFils: 5400 },
  { nameEn: '12 pieces', nameAr: '12 حبة', priceFils: 9800 },
];

/** What each picture in prisma/photos shows. */
export const PHOTOS = {
  evening: {
    en: 'An open box with dark, milk and white chocolates',
    ar: 'علبة مفتوحة فيها شوكولاتة داكنة وبالحليب وبيضاء',
  },
  rose: {
    en: 'An open box with raspberry and white chocolates',
    ar: 'علبة مفتوحة فيها شوكولاتة بالتوت وشوكولاتة بيضاء',
  },
  garden: {
    en: 'An open box with pistachio and dark chocolates',
    ar: 'علبة مفتوحة فيها شوكولاتة بالفستق وشوكولاتة داكنة',
  },
  saffron: {
    en: 'An open box with caramel and praline chocolates',
    ar: 'علبة مفتوحة فيها شوكولاتة بالكراميل والبرالين',
  },
  raspberry: { en: 'One raspberry chocolate', ar: 'حبة شوكولاتة بالتوت' },
  'raspberry-cut': { en: 'A raspberry chocolate cut open', ar: 'حبة شوكولاتة بالتوت مقطوعة إلى نصفين' },
  pistachio: { en: 'One pistachio chocolate', ar: 'حبة شوكولاتة بالفستق' },
  ganache: { en: 'One dark chocolate with a little gold leaf', ar: 'حبة شوكولاتة داكنة مع قليل من ورق الذهب' },
  caramel: { en: 'One saffron caramel chocolate', ar: 'حبة شوكولاتة بكراميل الزعفران' },
  praline: { en: 'One hazelnut praline chocolate', ar: 'حبة شوكولاتة ببرالين البندق' },
} as const;

type Photo = keyof typeof PHOTOS;
type Item = {
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  ground: 'PLAIN' | 'RASPBERRY' | 'PISTACHIO' | 'SAFFRON';
  hasPlaque: boolean;
  stagePosition: number | null;
  daysOnline: number; // publishedAt = now minus this many days. "New" for 14 days
  sizes: { nameEn: string; nameAr: string; priceFils: number; compareAtFils?: number; stock: number }[];
  photos: Photo[]; // the first one is the cover
};

const withStock = (sizes: typeof BOX_SIZES, stock: number[]) =>
  sizes.map((size, i) => ({ ...size, stock: stock[i] ?? 0 }));

export const ITEMS: Item[] = [
  {
    slug: 'the-evening-box',
    nameEn: 'The Evening Box',
    nameAr: 'علبة المساء',
    descriptionEn: 'A little of everything we make.',
    descriptionAr: 'تشكيلة من كل ما نصنعه.',
    ground: 'PLAIN',
    hasPlaque: true,
    stagePosition: 1,
    daysOnline: 90,
    sizes: withStock(BOX_SIZES, [18, 24, 9]),
    photos: ['evening', 'ganache', 'raspberry'],
  },
  {
    slug: 'the-rose-box',
    nameEn: 'The Rose Box',
    nameAr: 'علبة الورد',
    descriptionEn: 'Raspberry, rose and white chocolate.',
    descriptionAr: 'توت وورد وشوكولاتة بيضاء.',
    ground: 'RASPBERRY',
    hasPlaque: true,
    stagePosition: 2,
    daysOnline: 80,
    sizes: withStock(BOX_SIZES, [14, 11, 2]),
    photos: ['rose', 'raspberry', 'raspberry-cut'],
  },
  {
    slug: 'the-garden-box',
    nameEn: 'The Garden Box',
    nameAr: 'علبة البستان',
    descriptionEn: 'Pistachio, orange blossom and dark chocolate.',
    descriptionAr: 'فستق وزهر البرتقال وشوكولاتة داكنة.',
    ground: 'PISTACHIO',
    hasPlaque: true,
    stagePosition: 3,
    daysOnline: 70,
    sizes: withStock(BOX_SIZES, [16, 12, 6]),
    photos: ['garden', 'pistachio'],
  },
  {
    slug: 'the-saffron-box',
    nameEn: 'The Saffron Box',
    nameAr: 'علبة الزعفران',
    descriptionEn: 'Saffron caramel and hazelnut praline.',
    descriptionAr: 'كراميل الزعفران وبرالين البندق.',
    ground: 'SAFFRON',
    hasPlaque: true,
    stagePosition: 4,
    daysOnline: 3, // the one that says "New"
    sizes: withStock(BOX_SIZES, [21, 4, 8]),
    photos: ['saffron', 'caramel', 'praline'],
  },
  {
    slug: 'raspberry-and-rose',
    nameEn: 'Raspberry and rose',
    nameAr: 'توت وورد',
    descriptionEn: 'Rose ganache over raspberry, in a thin shell.',
    descriptionAr: 'غاناش الورد فوق طبقة من التوت، داخل قشرة رقيقة.',
    ground: 'RASPBERRY',
    hasPlaque: false,
    stagePosition: null,
    daysOnline: 60,
    sizes: withStock(SMALL_SIZES, [24, 3]),
    photos: ['raspberry', 'raspberry-cut'],
  },
  {
    slug: 'pistachio-and-orange-blossom',
    nameEn: 'Pistachio and orange blossom',
    nameAr: 'فستق وزهر البرتقال',
    descriptionEn: 'Pistachio praline with a little orange blossom.',
    descriptionAr: 'برالين الفستق مع لمسة من زهر البرتقال.',
    ground: 'PISTACHIO',
    hasPlaque: false,
    stagePosition: null,
    daysOnline: 50,
    sizes: withStock(SMALL_SIZES, [30, 17]).map((size, i) => (i === 0 ? { ...size, compareAtFils: 6000 } : size)),
    photos: ['pistachio'],
  },
];

/** All six contain the same and keep equally long. */
export const ALLERGENS = ['MILK', 'SOY', 'NUTS'] as const;
export const SHELF_LIFE_WEEKS = 3;

export const CODES = [
  { code: 'WELCOME10', type: 'PERCENT', value: 10, perCustomerLimit: 1 },
  { code: 'EVENING25', type: 'FIXED', value: 2500, minSubtotalFils: 15000, assignedOnly: true }, // on Omar's account
  { code: 'EID15', type: 'PERCENT', value: 15, maxDiscountFils: 6000, isActive: false },
] as const;

/** Invented people. The addresses end with example.com, so nothing ever reaches a real person. */
export const CLIENTS = [
  { nameEn: 'Omar Khalil', nameAr: 'عمر خليل', email: 'omar@example.com', phone: '+971501234561', locale: 'en' }, // the demonstration sign-in
  { nameEn: 'Sara Ahmed', nameAr: 'سارة أحمد', email: 'sara@example.com', phone: '+971501234560', locale: 'ar' },
  { nameEn: 'Lina Haddad', nameAr: 'لينا حداد', email: 'lina@example.com', phone: '+971501234562', locale: 'ar' },
  { nameEn: 'Maryam Ali', nameAr: 'مريم علي', email: 'maryam@example.com', phone: '+971501234563', locale: 'ar' },
  { nameEn: 'Daniel Reyes', nameAr: 'دانيال رييس', email: 'daniel@example.com', phone: '+971501234564', locale: 'en' },
  { nameEn: 'Huda Saleh', nameAr: 'هدى صالح', email: 'huda@example.com', phone: '+971501234565', locale: 'ar' },
] as const;
