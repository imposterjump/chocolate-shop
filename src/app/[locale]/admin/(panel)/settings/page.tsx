import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SettingsForm } from '@/components/admin/settings/form';
import { Team } from '@/components/admin/settings/team';
import { getSettingsToEdit } from '@/server/queries/settings';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  await requireRole('owner');
  return { title: (await getTranslations('admin.nav'))('settings') };
}

export default async function SettingsPage() {
  const { id } = await requireRole('owner');
  const { fields, dueOn, team } = await getSettingsToEdit(new Date());
  return (
    <>
      <SettingsForm saved={fields} dueOn={dueOn} />
      <div className="sheet">
        <Team people={team} me={id} language={fields.teamLocale} />
      </div>
    </>
  );
}
