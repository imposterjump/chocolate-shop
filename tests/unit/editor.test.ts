import { describe, expect, test } from 'vitest';
import { changed, type Fields, fieldsOf, read } from '@/components/admin/items/fields';
import { readCount, readPrice } from '@/lib/item';
import type { ItemToEdit } from '@/server/queries/items';

const ROSE = {
  id: 'rose',
  slug: 'the-rose-box',
  nameEn: 'The Rose Box',
  nameAr: 'علبة الورد',
  descriptionEn: 'Raspberry and rose.',
  descriptionAr: 'توت وورد.',
  priceFils: 15550,
  compareAtFils: 123400,
  stock: 14,
  lowStockAt: 5,
  allergens: ['MILK', 'NUTS'],
  shelfLifeWeeks: 3,
  ground: 'RASPBERRY',
  hasPlaque: true,
  isVisible: true,
  stagePosition: 2,
  images: [{ id: 'photo', altEn: 'The open box', altAr: null, key: 'products/photo', isCutout: true }],
} as unknown as ItemToEdit;
const rose = fieldsOf(ROSE);
/** What is wrong when somebody types this into the editor of the Rose Box. */
const wrongAfter = (typed: Partial<Fields>) => read({ ...rose, ...typed }).wrong;

test('what is not touched comes back as it was', () => {
  const { input, wrong, missing } = read(rose);
  expect(wrong).toEqual({});
  expect(missing).toEqual([]);
  expect(input).toEqual({
    slug: 'the-rose-box',
    nameEn: 'The Rose Box',
    nameAr: 'علبة الورد',
    descriptionEn: 'Raspberry and rose.',
    descriptionAr: 'توت وورد.',
    priceFils: 15550,
    compareAtFils: 123400,
    wanted: 14,
    lowStockAt: 5,
    allergens: ['MILK', 'NUTS'],
    shelfLifeWeeks: 3,
    ground: 'RASPBERRY',
    hasPlaque: true,
    isVisible: true,
    stagePosition: 2,
    photos: [{ id: 'photo', altEn: 'The open box', altAr: '' }],
  });
});

test('a new chocolate is hidden and has no price, and can be saved like that', () => {
  const { input, wrong, missing } = read(fieldsOf(null));
  expect(wrong).toEqual({});
  expect(missing).toHaveLength(5);
  expect(input).toMatchObject({ isVisible: false, priceFils: 0, compareAtFils: null, wanted: 0, lowStockAt: 5 });
});

test('photos that are still on their way wait, those that are there are sent in their order', () => {
  const [photo] = rose.photos;
  if (!photo) throw new Error('no photo');
  const file = {} as File;
  const second = { ...photo, key: 'new-1', id: 'second' };
  expect(read({ ...rose, photos: [second, photo] }).input.photos.map(({ id }) => id)).toEqual(['second', 'photo']);
  const lost = { ...second, id: '', upload: { file, percent: 0, lost: 'UNKNOWN' as const } };
  expect(read({ ...rose, photos: [photo, lost] }).wrong).toEqual({ photos: true });
});

test('a change that is taken back is none', () => {
  expect(changed({ price: '156', nameEn: 'The Rose Box' }, rose)).toEqual({ price: '156' });
  expect(changed({ allergens: ['MILK'], photos: [] }, rose)).toEqual({ allergens: ['MILK'], photos: [] });
  expect(changed({ allergens: ['MILK', 'NUTS'], photos: [...rose.photos] }, rose)).toEqual({});
});

describe('what is typed', () => {
  test.each<[string, number | null]>([
    ['155', 15500],
    [' ١٥٥٫٢٥ ', 15525], // Arabic digits and their decimal mark
    ['10,000', 1_000_000],
    ['0', 0],
    ['10,000.25', null], // above the limit
    ['155.10', null], // there is no coin for that
    ['155,50', null], // could be 155.50 or 15,550
    ['free', null],
  ])('the price "%s" is %s fils', (typed, fils) => expect(readPrice(typed)).toBe(fils));

  test.each<[string, number | null]>([
    ['14', 14],
    [' ١٢ ', 12],
    ['9999', 9999],
    ['10000', null],
    ['-1', null],
    ['1.5', null],
    ['', null],
    ['1e3', null],
  ])('the number "%s" is %s', (typed, count) => expect(readCount(typed)).toBe(count));

  test.each<[Partial<Fields>, object]>([
    [{ price: '155.10' }, { price: 'priceStep' }],
    [{ oldPrice: '155.50' }, { oldPrice: 'oldLower' }], // no offer if it is not higher
    [{ oldPrice: ' ' }, {}],
    [{ price: 'x', oldPrice: '1' }, { price: 'priceStep' }], // which one is lower is not known yet
    [{ stock: '' }, { stock: 'countBad' }],
    [{ lowStockAt: '10000' }, { lowStockAt: 'countBad' }],
    [{ weeks: '0' }, { weeks: 'weeksBad' }],
    [{ weeks: '100' }, { weeks: 'weeksBad' }],
    [{ weeks: '' }, {}],
    [{ price: '' }, { isVisible: 'missing' }], // BR-28
    [{ nameAr: '' }, { isVisible: 'missing' }],
    [{ nameAr: '  ' }, { isVisible: 'missing' }], // as on the server
    [{ nameAr: '', price: '', isVisible: false }, {}],
  ])('%o is answered with %o', (typed, wrong) => expect(wrongAfter(typed)).toEqual(wrong));
});
