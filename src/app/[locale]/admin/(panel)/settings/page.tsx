import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SettingsForm } from '@/components/admin/settings/form';
import { SettingsTabs } from '@/components/admin/settings/tabs';
import { getSettingsToEdit } from '@/server/queries/settings';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  await requireRole('owner');
  return { title: (await getTranslations('admin.nav'))('settings') };
}

export default async function SettingsPage() {
  await requireRole('owner');
  const { fields, dueOn } = await getSettingsToEdit(new Date());
  return (
    <SettingsForm saved={fields} dueOn={dueOn}>
      <SettingsTabs here="shop" />
    </SettingsForm>
  );
}
