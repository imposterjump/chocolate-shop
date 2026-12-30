import { textsIn } from '@/i18n/texts';
import { dubaiDay } from '@/lib/dates';
import { toExcel } from '@/server/excel';
import { log, traceOf } from '@/server/log';
import { exportClients, exportOrders, exportStock } from '@/server/queries/export';
import { currentUser, may } from '@/server/session';

const FILES = { orders: exportOrders, clients: exportClients, stock: exportStock };

/**
 * An Excel file for the owner, in the language of the page it was asked for on (FR-EXP-01). The browser stores whatever
 * comes back and shows no page. So nobody is sent to the sign-in, that would be a file too: a sentence says what is wrong.
 */
export async function GET(request: Request, { params }: RouteContext<'/api/export/[type]'>) {
  const [{ type }, user] = await Promise.all([params, currentUser()]);
  const locale = new URL(request.url).searchParams.get('lang') === 'ar' ? 'ar' : 'en';
  const sorry = async (status: number, code: 'NOT_ALLOWED' | 'NOT_FOUND' | 'UNKNOWN') =>
    new Response((await textsIn(locale))(`errors.${code}`), { status });
  if (!may(user, 'owner')) return sorry(403, 'NOT_ALLOWED');
  if (!Object.hasOwn(FILES, type)) return sorry(404, 'NOT_FOUND');
  try {
    const file = await toExcel(await FILES[type as keyof typeof FILES](locale));
    log.info({ action: 'export', type, by: user.id }, 'exported'); // names and addresses leave the shop with it
    return new Response(file, {
      headers: {
        'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'content-disposition': `attachment; filename="${type}-${dubaiDay(new Date())}.xlsx"`,
        'cache-control': 'no-store',
      },
    });
  } catch (error) {
    log.error({ action: 'export', ...traceOf(error) }, 'action failed');
    return sorry(500, 'UNKNOWN');
  }
}
