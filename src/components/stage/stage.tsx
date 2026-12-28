import type { ReactNode } from 'react';
import type { Ground as GroundName } from '@/generated/prisma/enums';
import { Ground } from './ground';

type Props = { ground: GroundName; hasPlaque: boolean; children: ReactNode };

/** Where a chocolate is shown: its moving ground, a Piece, and one element with the class slab. */
export function Stage({ ground, hasPlaque, children }: Props) {
  return (
    <section data-g={ground} className="stage ground-gradient">
      <Ground ground={ground} pitch={hasPlaque ? 0.6 : 0.45} always />
      {children}
    </section>
  );
}
