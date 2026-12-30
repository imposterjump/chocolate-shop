import { getLocale, getTranslations } from 'next-intl/server';
import { Table } from '@/components/admin/table';
import { Price } from '@/components/ui/price';
import { barsOf, weeksOf } from '@/lib/chart';
import type { getFigures, Period } from '@/server/queries/reports';
import { Chart } from './chart';
import { Either } from './either';

type Props = {
  figures: Awaited<ReturnType<typeof getFigures>>;
  period: Period;
  /** Nobody has ever ordered anything */
  isNew: boolean;
};

/** Sales over the time, as a chart or as a table (FR-ADB-03). A phone has no room for more than a month of days, it gets weeks. */
export async function Sales({ figures: { unit, sold, fils }, period, isNew }: Props) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const words = { now: t('admin.dash.now'), today: t('common.when.todayTitle') };
  const bars = barsOf(unit, sold, words, locale);
  const weeks = unit === 'day' && bars.length > 31 ? weeksOf(sold, locale) : undefined;
  const [title, titleOfWeeks] = [t(`admin.dash.per.${unit}`), t('admin.dash.per.week')];
  const empty = fils > 0 ? undefined : t(isNew ? 'admin.dash.empty' : 'admin.dash.nothing');
  return (
    <Either
      className="sales"
      title={<h2>{title}</h2>}
      titleOfPicture={
        weeks && (
          <>
            <h2 className="max-sm:hidden">{title}</h2>
            <h2 className="sm:hidden">{titleOfWeeks}</h2>
          </>
        )
      }
      picture={
        <>
          <div className={weeks && 'max-sm:hidden'}>
            {/* Another period is another chart: it grows anew, and the bar that somebody had pointed at was another day */}
            <Chart key={period} title={title} bars={bars} empty={empty} />
          </div>
          {weeks && (
            <div className="sm:hidden">
              <Chart key={period} title={titleOfWeeks} bars={weeks} empty={empty} />
            </div>
          )}
        </>
      }
      table={
        <Table columns={[t(`admin.dash.unit.${unit}`), t('admin.dash.sales')]} isSmall>
          {bars.toReversed().map(({ name, fils }) => (
            <tr key={name}>
              <td>{name}</td>
              <td>
                <Price fils={fils} isSum />
              </td>
            </tr>
          ))}
        </Table>
      }
      hint={t('admin.dash.salesHint')}
    />
  );
}
