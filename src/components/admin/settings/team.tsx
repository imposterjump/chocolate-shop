'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { focusOn } from '@/components/ui/focus-on-change';
import { Fold } from '@/components/ui/fold';
import { toast } from '@/components/ui/toast';
import type { Locale } from '@/i18n/routing';
import { answerOf, type Result } from '@/lib/result';
import { apart, listWords } from '@/lib/words';
import { changeMember, sendLink, takeBack } from '@/server/actions/admin/team';
import type { Member } from '@/server/queries/settings';
import { Invite } from './invite';

type Props = { people: Member[]; me: string; language: Locale };

/** Who may enter the admin, the owner alone sees it. Everything here counts at once and waits for no "Save" (FR-ASE-06). */
export function Team({ people, me, language }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  // Whoever is taken off the list makes the others move up under the finger. A new round closes them all
  const [round, setRound] = useState(0);
  // One's own line last: with a second owner it grows by two buttons, and would push those of others under the finger
  const lines = people.toSorted((a, b) => Number(a.id === me) - Number(b.id === me));
  // Whoever was only invited does not count yet, the server says the same
  const owners = people.filter(({ role, banned, hasPassword }) => role === 'owner' && !banned && hasPassword);
  const change = ({ id, name }: Member, label: string, news: Partial<Pick<Member, 'role' | 'banned'>>) => {
    const what = news.role ?? (news.banned ? 'off' : 'on');
    const say = () => toast(t('admin.team.now', { name: apart(name), what }));
    return (
      <Act
        label={label}
        asksFirst={id === me}
        action={() => changeMember({ id, ...news })}
        // The whole document: nothing of the admin stays in the memory of the browser
        onDone={() => (id === me ? location.assign(`/${locale}/admin/login`) : say())}
      />
    );
  };

  return (
    <section className="max-w-[640px]">
      <h2 id="team">{t('admin.team.title')}</h2>
      <p className="text-muted mb-3">{t('admin.team.hint')}</p>
      <div className="[&>.fold+.fold]:border-t-0">
        {lines.map((person) => {
          const { id, name, email, role, banned, hasPassword } = person;
          const isLast = owners.length === 1 && owners[0]?.id === id;
          const isMe = id === me;
          const words = [
            role,
            ...(banned ? ['isOff' as const] : hasPassword ? [] : ['noPassword' as const]),
            ...(isMe ? ['you' as const] : []),
          ];
          const about = (
            <>
              <bdi dir="ltr" className="break-all">
                {email}
              </bdi>
              <br />
              {listWords(
                words.map((word) => t(`admin.team.${word}`)),
                locale,
              )}
            </>
          );
          return (
            <Fold key={`${id} ${round}`} title={name} hint={about}>
              <p className="text-muted">{about}</p>
              {isLast && <p className="mt-3">{t('errors.LAST_OWNER')}</p>}
              <div className="mt-4 grid gap-2.5 pb-5 md:flex md:flex-wrap">
                {/* First, so that "Switch on" never makes room for "Make owner" under the same finger */}
                {hasPassword || banned || isMe ? (
                  !isLast && change(person, t(banned ? 'admin.team.on' : 'admin.team.off'), { banned: !banned })
                ) : (
                  <Act
                    label={t('admin.team.takeBack')}
                    action={() => takeBack({ id })}
                    isOver={t('admin.team.over', { name: apart(name) })}
                    onDone={() => {
                      setRound((n) => n + 1);
                      toast(t('admin.team.takenBack', { name: apart(name) }));
                      focusOn('#team'); // the line with the button is gone
                    }}
                  />
                )}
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
              </div>
            </Fold>
          );
        })}
      </div>
      <Invite language={language} />
    </section>
  );
}

type Acting = {
  label: string;
  asksFirst?: boolean;
  action: () => Promise<Result>;
  /** What to say when there was nothing left to do, because the page is older than what happened */
  isOver?: string;
  onDone: () => void;
};

/** One button. It waits for its own answer only, the others can be pressed meanwhile. */
function Act({ label, asksFirst = false, action, isOver, onDone }: Acting) {
  const t = useTranslations();
  const [isAsked, setIsAsked] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const restsUntil = useRef(0);

  const act = async () => {
    if (Date.now() < restsUntil.current) return;
    setIsBusy(true);
    const answer = await answerOf(action());
    setIsBusy(false);
    setIsAsked(false);
    const problem = answer.ok ? undefined : answer.error.code;
    // A second quick tap would undo it, or send a second email. Without an answer nothing has changed: try again at once
    if (problem !== 'UNKNOWN') restsUntil.current = Date.now() + 1500;
    if (!problem) return onDone();
    toast((problem === 'NOT_FOUND' && isOver) || t(`errors.${problem}`));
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
