'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChoiceCell } from '@/components/ui/choice-cell';
import { Field } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import type { Locale } from '@/i18n/routing';
import { goOn, leadTo } from '@/lib/keyboard';
import { TEXT } from '@/lib/limits';
import { answerOf } from '@/lib/result';
import { Invitation, wrongIn } from '@/lib/settings';
import { apart } from '@/lib/words';
import { inviteMember } from '@/server/actions/admin/team';

const EMPTY = { name: '', email: '', role: 'staff' as 'staff' | 'owner' };

/** "Invite someone". They get an email in the language of the team, and choose a password. */
export function Invite({ language }: { language: Locale }) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState(EMPTY);
  const [wasChecked, setWasChecked] = useState(false); // nobody is told off before pressing "Send"
  const [isBusy, setIsBusy] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    setWasChecked(true);
    const [first] = Object.keys(wrongIn(typed, Invitation));
    if (first) return leadTo(event.currentTarget.elements.namedItem(first) as HTMLElement);
    setIsBusy(true);
    const answer = await answerOf(inviteMember(typed));
    setIsBusy(false);
    if (!answer.ok) return toast(t(`errors.${answer.error.code}`));
    const there = answer.data;
    toast(there ? t(`admin.team.${there.was}`, { ...there, name: apart(there.name) }) : t('admin.team.sent'));
    setTyped(EMPTY);
    setWasChecked(false);
    setIsOpen(false);
    opener.current?.focus();
  };

  const wrong = wasChecked ? wrongIn(typed, Invitation) : {};
  const field = (name: 'name' | 'email') => ({
    name,
    label: t(`admin.team.${name}`),
    value: typed[name],
    autoComplete: 'off',
    onChange: ({ target }: { target: { value: string } }) => setTyped({ ...typed, [name]: target.value }),
    error: wrong[name] && t(`admin.set.wrong.${wrong[name]}`),
  });
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="text-link mt-3"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {t('admin.team.invite')}
      </button>
      {isOpen && (
        <form onSubmit={send} onKeyDown={goOn} noValidate className="fields">
          <Field {...field('name')} maxLength={TEXT.name} enterKeyHint="next" autoFocus />
          <Field
            {...field('email')}
            type="email"
            dir="ltr"
            maxLength={254}
            hint={t(language === 'en' ? 'admin.team.inEnglish' : 'admin.team.inArabic')}
          />
          <fieldset className="min-w-0">
            <legend className="mb-1.5 font-medium text-[.9375rem]">{t('admin.team.role')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['staff', 'owner'] as const).map((role) => (
                <ChoiceCell
                  key={role}
                  name="role"
                  label={t(`admin.team.${role}`)}
                  checked={typed.role === role}
                  onChange={() => setTyped({ ...typed, role })}
                />
              ))}
            </div>
          </fieldset>
          <Button type="submit" busy={isBusy}>
            {t('admin.team.send')}
          </Button>
        </form>
      )}
    </>
  );
}
