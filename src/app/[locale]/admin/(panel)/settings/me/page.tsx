import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Notify } from '@/components/admin/settings/notify';
import { SignOut } from '@/components/admin/settings/sign-out';
import { Sound } from '@/components/admin/settings/sound';
import { SettingsTabs } from '@/components/admin/settings/tabs';
import { LanguageLink } from '@/components/ui/language-link';
import { TextLink } from '@/components/ui/link-button';
import { ThemeRow } from '@/components/ui/theme-switch';
import { apart } from '@/lib/words';
import { pushKey } from '@/server/notifications/push';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  await requireRole('staff');
  return { title: (await getTranslations('admin.set.tab'))('me') };
}

/** "You and this device": what is nobody else's business, and the way out. For everybody in the team (FR-ADM-06). */
export default async function MePage() {
  const { id, name, role } = await requireRole('staff');
  const t = await getTranslations('admin');
  return (
    <div className="sheet">
      <div className="sheet-head">
        <h1>{t('nav.settings')}</h1>
      </div>
      <div>
        <SettingsTabs here="me" />
        <div className="lines">
          <p>
            {t('me.language')} <LanguageLink className="text-link" />
          </p>
          <ThemeRow />
          <Sound />
          {pushKey && <Notify pushKey={pushKey} userId={id} />}
          <p>
            <TextLink href="/">{t('me.shop')}</TextLink>
          </p>
          <p>
            <span>{t('me.who', { name: apart(name), role: t(`role.${role === 'owner' ? 'owner' : 'staff'}`) })}</span>
            <SignOut />
          </p>
        </div>
      </div>
    </div>
  );
}
