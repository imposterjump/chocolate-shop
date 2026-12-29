'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Refresh } from '@/components/shop/refresh';
import { play, wake } from '@/lib/tone';

const KEY = 'sound';
const isOn = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

/** What this tab has seen. Outside of the page: whoever goes from order to order would miss what comes in between. */
let known: Set<number> | undefined;

/**
 * Notices orders that have come since the last look: their rows are marked for ten seconds, a screen reader hears their
 * numbers, and one short tone is played if somebody wants it. A card order counts from the moment it is paid.
 */
export function Arrivals({ numbers }: { numbers: number[] }) {
  const t = useTranslations('order');
  const [said, setSaid] = useState('');
  useEffect(() => {
    const seen = known ?? new Set(numbers); // nothing is new when one arrives
    known = seen;
    const fresh = numbers.filter((number) => !seen.has(number));
    if (fresh.length === 0) return;
    for (const number of fresh) {
      seen.add(number);
      document.getElementById(`order-${number}`)?.setAttribute('data-fresh', '');
    }
    setSaid(fresh.map((number) => t('number', { number })).join(', '));
    if (isOn()) void play();
  }, [numbers, t]);
  return (
    <>
      <Refresh after={11} /> {/* never later than 15 seconds (FR-AOR-05) */}
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  );
}

/** "Sound for new orders", remembered on this device. Browsers want one tap before a page may be heard: it is this one. */
export function Sound() {
  const t = useTranslations('admin.orders');
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!isOn()) return;
    setOn(true);
    return wake(); // after a reload the first tap anywhere is enough
  }, []);
  const change = (on: boolean) => {
    setOn(on);
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {}
    if (on) void play();
  };
  return (
    <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" autoComplete="off" checked={on} onChange={({ target }) => change(target.checked)} />
      {t('sound')}
    </label>
  );
}
