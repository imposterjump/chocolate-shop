'use client';

import { useEffect, useRef } from 'react';
import type { Look } from '@/lib/ground/engine';
import { withEngine } from '@/lib/ground/load';

type Props = Pick<Look, 'ground' | 'pitch'> & {
  /** Only for a tile, which is painted while this is true. A stage flows whenever it is in view */
  live?: boolean;
};

/** The moving chocolate behind a piece. Until it is painted, and wherever it cannot be, the gradient of [data-g] is seen. */
export function Ground({ ground, pitch, live }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const always = live === undefined;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const stay = new AbortController();
    const { signal } = stay;
    withEngine(({ register, light }) => {
      if (signal.aborted) return;
      signal.addEventListener('abort', register(canvas, { ground, pitch, always }));
      if (!always || !matchMedia('(hover: hover)').matches) return;
      const follow = ({ clientX, clientY }: PointerEvent) =>
        light(canvas, clientX / innerWidth - 0.5, 0.5 - clientY / innerHeight);
      canvas.parentElement?.addEventListener('pointermove', follow, { signal });
    });
    return () => stay.abort();
  }, [ground, pitch, always]);

  useEffect(() => {
    const canvas = ref.current;
    if (canvas && live !== undefined) withEngine(({ setLive }) => setLive(canvas, live));
  }, [live]);

  // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas without tabindex cannot be focused
  return <canvas ref={ref} aria-hidden="true" className="ground" />;
}
