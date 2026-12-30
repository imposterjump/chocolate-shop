'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, type PointerEvent, useState } from 'react';
import { Price } from '@/components/ui/price';
import { type Bar, scaleOf } from '@/lib/chart';
import { showMoney } from '@/lib/money';

/**
 * One bar for each hour, day, week or month, plain boxes without a chart library. The number of one bar is shown to whoever
 * points at it, puts a finger on it or goes along the chart with the arrow keys. Otherwise only the highest one has its number.
 */
export function Chart({ title, bars, empty }: { title: string; bars: Bar[]; empty?: string }) {
  const t = useTranslations('common.price');
  const isRtl = useLocale() === 'ar';
  const [at, setAt] = useState<number>();
  const highest = Math.max(...bars.map(({ fils }) => fils));
  const scale = scaleOf(highest);
  const top = scale.at(-1) ?? highest;

  const last = bars.length - 1;
  const point = ({ currentTarget, clientX }: PointerEvent) => {
    const { x, width } = currentTarget.getBoundingClientRect();
    const way = (clientX - x) / width;
    setAt(Math.min(last, Math.max(0, Math.floor((isRtl ? 1 - way : way) * bars.length))));
  };
  const above = (n: number) =>
    ({ '--at': (n + 0.5) / bars.length, '--high': (bars[n]?.fils ?? 0) / top }) as CSSProperties;
  const best = bars.findIndex(({ fils }) => fils === highest);
  const seen = at === undefined ? undefined : bars[at];
  const { name, fils } = bars[at ?? last] ?? { name: '', fils: 0 };

  return (
    <div className="chart">
      <div aria-hidden="true">
        {scale.toReversed().map((fils) => (
          <span key={fils}>{showMoney(fils)}</span>
        ))}
      </div>
      <div
        className="plot"
        style={{ '--steps': scale.length - 1 } as CSSProperties}
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={({ pointerType }) => pointerType === 'mouse' && setAt(undefined)}
        onPointerCancel={() => setAt(undefined)} // the finger moves the page
      >
        {bars.map(({ name, fils }, n) => (
          <i key={name} data-on={n === at || undefined} style={{ '--high': fils / top } as CSSProperties} />
        ))}
        {empty && <p className="none">{empty}</p>}
        {seen ? (
          // The keys: as the same paragraph, one would begin with the width of the other
          <p key="tip" className="tip" aria-hidden="true" style={above(at ?? 0)}>
            <b>
              <Price fils={seen.fils} isSum />
            </b>
            {seen.name}
          </p>
        ) : (
          highest > 0 && (
            <p
              key="cap"
              className="cap"
              aria-hidden="true"
              style={{ ...above(best), '--wide': `${showMoney(highest).length}ch` } as CSSProperties}
            >
              {showMoney(highest)}
            </p>
          )
        )}
        <input
          type="range"
          aria-label={title}
          aria-valuetext={`${name}: ${t('aed', { amount: showMoney(fils) })}`}
          max={last}
          value={at ?? last}
          onChange={({ target }) => setAt(Number(target.value))}
          onFocus={() => setAt(last)}
          onBlur={() => setAt(undefined)}
        />
      </div>
      <div aria-hidden="true">
        {bars.map(({ name, mark, from }) => (
          <span key={name} data-from={from}>
            {mark}
          </span>
        ))}
      </div>
    </div>
  );
}
