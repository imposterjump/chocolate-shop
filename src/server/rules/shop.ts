import 'server-only';

// What stands where in the shop, and what it says about its price. The items come in the order of getShop():
// first those with a place on the landing page, then the others, oldest first.

type Item = { stagePosition: number | null; stock: number; images: { isCutout: boolean }[] };

/** "Only 2 boxes left", from the number on that the owner has set. */
export const isRare = ({ stock, lowStockAt }: { stock: number; lowStockAt: number }) =>
  stock > 0 && stock <= lowStockAt;

/** The old price, only if the item is really on offer (BR-22). */
export const oldPriceOf = ({ priceFils, compareAtFils }: { priceFils: number; compareAtFils: number | null }) =>
  compareAtFils && compareAtFils > priceFils ? compareAtFils : null;

/**
 * The boxes that take turns on the landing page (BR-17). The liquid can only be seen around a photo without background.
 * Is there no such photo at all, the first item stands there without one.
 */
export function pickBoxes<T extends Item>(items: T[]): T[] {
  const cutOut = items.filter(({ images: [cover] }) => cover?.isCutout);
  if (cutOut.length === 0) return items.slice(0, 1);
  const placed = cutOut.filter(({ stagePosition }) => stagePosition !== null);
  if (placed.length === 0) return cutOut.slice(0, 2);
  const available = placed.filter(({ stock }) => stock > 0);
  return available.length > 0 ? available : placed;
}
