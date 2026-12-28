'use client';

import { type ReactNode, type Ref, type TouchEvent, useRef } from 'react';
import type { Ground as GroundName } from '@/generated/prisma/enums';
import { Ground } from './ground';

type Props = {
  ground: GroundName;
  hasPlaque: boolean;
  /** 1 for the next, -1 for the one before, in the direction in which one reads */
  onSwipe?: (step: 1 | -1) => void;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
};

const EDGE = 24; // px at both sides belong to the "back" gesture of the phone

/** Where a chocolate is shown: its moving ground, a Piece, and one element with the class slab. */
export function Stage({ ground, hasPlaque, onSwipe, ref, children }: Props) {
  const from = useRef<{ x: number; y: number }>(null);

  const start = (event: TouchEvent) => {
    const { clientX: x, clientY: y } = event.changedTouches[0] as Touch;
    const isInside = x > EDGE && x < innerWidth - EDGE;
    // Two fingers zoom
    const isOurs = isInside && event.touches.length === 1 && !(event.target as Element).closest('.slab, .shots');
    from.current = isOurs ? { x, y } : null;
  };
  const end = (event: TouchEvent) => {
    if (!from.current) return;
    const { clientX, clientY } = event.changedTouches[0] as Touch;
    const x = clientX - from.current.x;
    const y = clientY - from.current.y;
    if (Math.abs(x) < 44 || Math.abs(x) < Math.abs(y) * 1.4) return;
    const isForward = document.dir === 'rtl' ? x > 0 : x < 0;
    onSwipe?.(isForward ? 1 : -1);
  };

  return (
    <section
      ref={ref}
      data-g={ground}
      onTouchStart={onSwipe && start}
      onTouchEnd={onSwipe && end}
      className="stage ground-gradient"
    >
      <Ground ground={ground} pitch={hasPlaque ? 0.6 : 0.45} always />
      {children}
    </section>
  );
}
