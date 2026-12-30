import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { currentUser, may } from '@/server/session';
import { TabRow } from '../tab-row';

const PARTS = { shop: '/admin/settings', team: '/admin/settings/team', me: '/admin/settings/me' } as const;
type Part = keyof typeof PARTS;
const NAMES = Object.keys(PARTS) as Part[];

/** The parts of the settings. Staff have only the last one, and nothing to choose from. */
export async function SettingsTabs({ here }: { here: Part }) {
  const [t, user] = await Promise.all([getTranslations('admin'), currentUser()]);
  if (!may(user, 'owner')) return null;
  return (
    <TabRow label={t('nav.settings')} at={NAMES.indexOf(here)}>
      {NAMES.map((part) => (
        <Link key={part} href={PARTS[part]} aria-current={part === here ? 'page' : undefined}>
          {t(`set.tab.${part}`)}
        </Link>
      ))}
    </TabRow>
  );
}
