'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Table } from '@/components/admin/table';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import type { Bar } from '@/lib/chart';
import { Chart } from './chart';

type Props = {
  days: Bar[];
  /** The same by weeks, if there are more days than a phone has room for */
  weeks?: Bar[];
  isNew: boolean;
};

/** Sales per day, as a chart or as a table (FR-ADB-03). */
export function Sales({ days, weeks, isNew }: Props) {
  const t = useTranslations('admin.dash');
  const [isTable, setIsTable] = useState(false);
  const empty = isNew ? t('empty') : undefined;
  const byWeek = !isTable && weeks;
  return (
    <section>
      <div className="flex items-baseline justify-between gap-5">
        <h2 className={byWeek ? 'max-sm:hidden' : undefined}>{t('perDay')}</h2>
        {byWeek && <h2 className="sm:hidden">{t('perWeek')}</h2>}
        <TextLink onClick={() => setIsTable(!isTable)}>{t(isTable ? 'asChart' : 'asTable')}</TextLink>
      </div>
      {isTable ? (
        <div className="mt-2.5 max-w-[420px]">
          <Table columns={[t('day'), t('sales')]} isSmall>
            {days.toReversed().map(({ name, fils }) => (
              <tr key={name}>
                <td>{name}</td>
                <td>
                  <Price fils={fils} isSum />
                </td>
              </tr>
            ))}
          </Table>
        </div>
      ) : (
        <>
          <div className={weeks && 'max-sm:hidden'}>
            {/* Another period is another chart: the bar that somebody had pointed at was a different day */}
            <Chart key={days.length} title={t('perDay')} bars={days} empty={empty} />
          </div>
          {weeks && (
            <div className="sm:hidden">
              <Chart title={t('perWeek')} bars={weeks} empty={empty} />
            </div>
          )}
        </>
      )}
      <p className="text-muted mt-3.5 text-[.875rem]">{t('salesHint')}</p>
    </section>
  );
}
