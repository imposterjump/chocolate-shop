import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Table } from '@/components/admin/table';
import { Empty } from '@/components/ui/empty';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';
import { sayCode } from '@/lib/code';
import { dubaiDay, showDay } from '@/lib/dates';
import { listCodes } from '@/server/queries/codes';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.nav'))('codes') };
}

export default async function CodesPage() {
  await requireRole('owner');
  const [t, locale, codes] = await Promise.all([getTranslations(), getLocale(), listCodes()]);
  const now = new Date();
  const add = <LinkButton href="/admin/codes/new">{t('admin.codes.add')}</LinkButton>;
  const state = ({ isActive, endsAt }: (typeof codes)[number]) => {
    if (!isActive) return 'admin.no';
    return endsAt && endsAt <= now ? 'admin.codes.ended' : 'admin.yes';
  };
  const [until, used, given] = [t('admin.codes.until'), t('admin.codes.used'), t('admin.codes.given')];
  return (
    <div className="sheet">
      <div className="sheet-head">
        <h1>{t('admin.nav.codes')}</h1>
        {codes.length > 0 && add}
      </div>
      {codes.length > 0 ? (
        <Table columns={[t('admin.codes.code'), t('admin.codes.does'), until, used, given, t('admin.codes.active')]}>
          {codes.map((code) => (
            <tr key={code.id}>
              <td>
                <Link href={`/admin/codes/${code.id}`}>
                  <bdi dir="ltr">{code.code}</bdi>
                </Link>
              </td>
              <td>{sayCode(t, locale, code)}</td>
              {code.endsAt ? (
                <td data-label={until}>{showDay(dubaiDay(code.endsAt), locale, now)}</td>
              ) : (
                <td className="first-letter:uppercase">{t('admin.codes.noEnd')}</td>
              )}
              <td data-label={used}>{code.used}</td>
              {code.givenFils > 0 ? (
                <td data-label={given}>
                  <Price fils={code.givenFils} />
                </td>
              ) : (
                <td />
              )}
              <td className={state(code) === 'admin.yes' ? undefined : 'text-muted'}>{t(state(code))}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title={t('admin.codes.empty')}>{add}</Empty>
      )}
    </div>
  );
}
