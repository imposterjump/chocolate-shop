import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SettingsTabs } from '@/components/admin/settings/tabs';
import { Team } from '@/components/admin/settings/team';
import { getSettings, getTeam } from '@/server/queries/settings';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  await requireRole('owner');
  return { title: (await getTranslations('admin.set.tab'))('team') };
}

export default async function TeamPage() {
  const { id } = await requireRole('owner');
  const [t, people, { teamLocale }] = await Promise.all([getTranslations('admin.nav'), getTeam(), getSettings()]);
  return (
    <div className="sheet">
      <div className="sheet-head">
        <h1>{t('settings')}</h1>
      </div>
      <SettingsTabs here="team" />
      <Team people={people} me={id} language={teamLocale} />
    </div>
  );
}
