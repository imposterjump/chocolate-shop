'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Fold } from '@/components/ui/fold';
import { toast } from '@/components/ui/toast';
import { answerOf, type Result } from '@/lib/result';
import { changeMember, sendLink } from '@/server/actions/admin/team';
import type { Member } from '@/server/queries/settings';
import { Invite } from './invite';

/** Who may enter the admin, the owner alone sees it. Everything here counts at once and waits for no "Save" (FR-ASE-06). */
export function Team({ people, me }: { people: Member[]; me: string }) {
  const t = useTranslations();
  const login = `/${useLocale()}/admin/login`;
  // Whoever was only invited does not count yet, the server says the same
  const owners = people.filter(({ role, banned, hasPassword }) => role === 'owner' && !banned && hasPassword);

  const change = ({ id }: Member, label: string, news: Partial<Pick<Member, 'role' | 'banned'>>) => (
    <Act
      label={label}
      asksFirst={id === me}
      action={() => changeMember({ id, ...news })}
      // The whole document: nothing of the admin stays in the memory of the browser
      onDone={() => (id === me ? location.assign(login) : toast(t('admin.save.saved')))}
    />
  );

  return (
    <section className="max-w-[640px]">
      <h2>{t('admin.team.title')}</h2>
      <p className="text-muted mb-3">{t('admin.team.hint')}</p>
      <div className="[&>.fold+.fold]:border-t-0">
        {people.map((person) => {
          const { id, name, email, role, banned, hasPassword } = person;
          const isLast = owners.length === 1 && owners[0]?.id === id;
          const state = banned ? 'isOff' : hasPassword ? null : 'noPassword';
          const about = (
            <>
              <bdi dir="ltr" className="break-all">
                {email}
              </bdi>
              <br />
              {t(`admin.team.${role}`)}
              {state && t('admin.team.with', { state: t(`admin.team.${state}`) })}
            </>
          );
          return (
            <Fold key={id} title={name} hint={about}>
              <p className="text-muted">{about}</p>
              {isLast && <p className="mt-3">{t('errors.LAST_OWNER')}</p>}
              <div className="mt-4 grid gap-2.5 pb-5 md:flex md:flex-wrap">
                {!isLast &&
                  !banned &&
                  change(person, t(role === 'owner' ? 'admin.team.toStaff' : 'admin.team.toOwner'), {
                    role: role === 'owner' ? 'staff' : 'owner',
                  })}
                {!banned && (
                  <Act
                    label={t('admin.team.newLink')}
                    action={() => sendLink({ id })}
                    onDone={() => toast(t('admin.team.linkSent'))}
                  />
                )}
                {!isLast && change(person, t(banned ? 'admin.team.on' : 'admin.team.off'), { banned: !banned })}
              </div>
            </Fold>
          );
        })}
      </div>
      <Invite />
    </section>
  );
}

type Acting = { label: string; asksFirst?: boolean; action: () => Promise<Result>; onDone: () => void };

/** One button. It waits for its own answer only, the others can be pressed meanwhile. */
function Act({ label, asksFirst = false, action, onDone }: Acting) {
  const t = useTranslations();
  const [isAsked, setIsAsked] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const act = async () => {
    setIsBusy(true);
    const answer = await answerOf(action());
    setIsBusy(false);
    setIsAsked(false);
    if (answer.ok) onDone();
    else toast(t(`errors.${answer.error.code}`));
  };
  const close = () => isBusy || setIsAsked(false);
  return (
    <>
      <Button kind="quiet" busy={isBusy} onClick={asksFirst ? () => setIsAsked(true) : act}>
        {label}
      </Button>
      {isAsked && (
        <Dialog title={t('admin.team.ownTitle')} text={t('admin.team.ownText')} onClose={close}>
          <Button kind="quiet" onClick={close}>
            {t('admin.team.ownNo')}
          </Button>
          <Button busy={isBusy} onClick={act}>
            {label}
          </Button>
        </Dialog>
      )}
    </>
  );
}
