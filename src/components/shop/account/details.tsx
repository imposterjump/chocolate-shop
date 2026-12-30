'use client';

import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useEffect, useRef, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { TextLink } from '@/components/ui/link-button';
import { OptionRow, Options } from '@/components/ui/option-row';
import { type Locale, routing } from '@/i18n/routing';
import { leadTo } from '@/lib/keyboard';
import { TEXT } from '@/lib/limits';
import { Me } from '@/lib/order-schema';
import { showPhone } from '@/lib/phone';
import { answerOf, type ErrorCode } from '@/lib/result';
import { saveDetails } from '@/server/actions/account';

type Props = { name: string; phone: string | null; email: string; locale: Locale; children: ReactNode };

/** Name, mobile and the language of the emails. One line each, until somebody wants to change them (FR-ACC-04). */
export function Details({ name, phone, email, locale, children }: Props) {
  const t = useTranslations();
  const [typed, setTyped] = useState<{ name: string; phone: string; locale: Locale }>();
  const [wasChecked, setWasChecked] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  const [isEnding, start] = useTransition();
  const back = useRef<HTMLParagraphElement>(null);
  const isOpen = typed !== undefined;
  useEffect(() => {
    if (!isOpen) return;
    return () => back.current?.querySelector('button')?.focus(); // closed again: where one came from
  }, [isOpen]);

  const close = () => {
    setTyped(undefined);
    setWasChecked(false);
    setError(undefined);
  };
  if (!typed) {
    const open = () => {
      setIsSaved(false);
      setTyped({ name, phone: phone ? showPhone(phone) : '', locale });
    };
    return (
      <>
        <p>
          <bdi>{name}</bdi>
        </p>
        {phone && (
          <p>
            <bdi dir="ltr">{showPhone(phone)}</bdi>
          </p>
        )}
        <p>
          <bdi dir="ltr">{email}</bdi>
        </p>
        <p>{`${t('account.details.language')}: ${t(`account.details.languages.${locale}`)}`}</p>
        <p role="status" className="mt-3 font-medium empty:hidden">
          {isSaved && t('account.details.saved')}
        </p>
        <p className="mt-3 text-muted">{t('account.details.hint')}</p>
        <p ref={back} className="mt-5 flex flex-wrap gap-x-7 gap-y-4">
          <TextLink onClick={open}>{t('account.details.change')}</TextLink>
          {children}
        </p>
      </>
    );
  }

  const read = Me.safeParse(typed);
  const isWrong = (field: 'name' | 'phone') =>
    wasChecked && read.error?.issues.some(({ path }) => path[0] === field)
      ? t.rich(`checkout.missing.${field}`, { ltr: (words) => <bdi dir="ltr">{words}</bdi> })
      : undefined;
  const isBusy = isSaving || isEnding;
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    setWasChecked(true);
    const first = read.error?.issues[0]?.path[0];
    if (first) return leadTo(event.currentTarget.elements.namedItem(String(first)) as HTMLElement);
    setIsSaving(true);
    setError(undefined);
    const answer = await answerOf(saveDetails(typed));
    setIsSaving(false);
    if (!answer.ok) return setError(answer.error.code);
    setIsSaved(true);
    start(close); // together with what the server has now
  };
  return (
    <form method="post" noValidate onSubmit={save} className="grid max-w-105 gap-5">
      <Field
        label={t('checkout.who.name')}
        name="name"
        value={typed.name}
        onChange={({ target }) => setTyped({ ...typed, name: target.value })}
        error={isWrong('name')}
        maxLength={TEXT.name}
        autoComplete="name"
        autoFocus
      />
      <Field
        label={t('checkout.who.mobile')}
        name="phone"
        type="tel"
        dir="ltr"
        value={typed.phone}
        onChange={({ target }) => setTyped({ ...typed, phone: target.value })}
        error={isWrong('phone')}
        maxLength={40}
        autoComplete="tel"
      />
      <Options question={t('account.details.language')}>
        {routing.locales.map((one) => (
          <OptionRow
            key={one}
            type="radio"
            name="locale"
            label={t(`account.details.languages.${one}`)}
            checked={typed.locale === one}
            onChange={() => setTyped({ ...typed, locale: one })}
          />
        ))}
      </Options>
      <p role="alert" className="font-medium text-danger empty:hidden">
        {error && t(`errors.${error}`)}
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Button type="submit" busy={isBusy}>
          {t('common.do.save')}
        </Button>
        <Button kind="quiet" onClick={() => isBusy || close()}>
          {t('common.do.discard')}
        </Button>
      </div>
    </form>
  );
}
