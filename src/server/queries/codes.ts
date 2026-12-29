import 'server-only';
import { cache } from 'react';
import { db } from '../db';

/** All codes with what became of them. There is no counter: the orders that are not cancelled are the uses. */
export async function listCodes() {
  const [codes, uses] = await Promise.all([
    db.discountCode.findMany({ orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }] }),
    db.order.groupBy({
      by: ['discountCodeId'],
      where: { discountCodeId: { not: null }, status: { not: 'CANCELLED' } },
      _count: true,
      _sum: { discountFils: true },
    }),
  ]);
  return codes.map((code) => {
    const found = uses.find(({ discountCodeId }) => discountCodeId === code.id);
    return { ...code, used: found?._count ?? 0, givenFils: found?._sum.discountFils ?? 0 };
  });
}

export const getCode = cache((id: string) => db.discountCode.findUnique({ where: { id } }));
export type CodeToEdit = NonNullable<Awaited<ReturnType<typeof getCode>>>;
