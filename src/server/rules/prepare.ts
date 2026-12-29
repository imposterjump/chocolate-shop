import 'server-only';

type Named = { nameEn: string; nameAr: string };
type Extra = Named & { extraId: string | null; text: string | null };
type Item = Named & { productId: string | null; quantity: number; inscription: string | null; extras: Extra[] };
export type ToPrepare = { number: number; items: Item[] };

type Count = Named & { count: number };
export type Work = {
  boxes: Count[];
  extras: Count[];
  /** Every name in chocolate and every card by itself, with the order it belongs to */
  plaques: { text: string; count: number; box: Named; number: number }[];
  cards: { text: string; count: number; name: Named; number: number }[];
};

/** Everything that has to be made for these orders, in their order (FR-AOR-10). */
export function listWork(orders: ToPrepare[]): Work {
  const boxes = new Map<string, Count>();
  const extras = new Map<string, Count>();
  const plaques: Work['plaques'] = [];
  const cards: Work['cards'] = [];
  const add = (all: Map<string, Count>, id: string | null, { nameEn, nameAr }: Named, count: number) => {
    const key = id ?? nameEn; // one that is deleted has only its name left
    all.set(key, { nameEn, nameAr, count: (all.get(key)?.count ?? 0) + count });
  };
  for (const { number, items } of orders) {
    for (const item of items) {
      const { productId, quantity: count, inscription } = item;
      add(boxes, productId, item, count);
      if (inscription) plaques.push({ text: inscription, count, box: item, number });
      for (const extra of item.extras) {
        add(extras, extra.extraId, extra, count);
        if (extra.text) cards.push({ text: extra.text, count, name: extra, number });
      }
    }
  }
  const most = (all: Map<string, Count>) => [...all.values()].sort((a, b) => b.count - a.count);
  return { boxes: most(boxes), extras: most(extras), plaques, cards };
}
