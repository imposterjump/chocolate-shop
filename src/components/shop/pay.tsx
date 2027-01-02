'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { focusOn } from '@/components/ui/focus-on-change';
import { LinkButton, TextLink } from '@/components/ui/link-button';
import { PhoneLink } from '@/components/ui/phone-link';
import { Price } from '@/components/ui/price';
import { useRouter } from '@/i18n/navigation';
import { latinDigits } from '@/lib/digits';
import { answerOf, type ErrorCode, type Result } from '@/lib/result';
import { finishDemoPayment, getPaymentStep, payInCash } from '@/server/actions/payment';

/** The two cards of the demonstration, and what becomes of them. */
const CARDS: Record<string, 'PAID' | 'FAILED'> = { '4242424242424242': 'PAID', '4000000000000002': 'FAILED' };
const inFours = (typed: string) =>
  (
    latinDigits(typed)
      .replace(/\D/g, '')
      .slice(0, 16)
      .match(/.{1,4}/g) ?? []
  ).join(' ');

type Step = 'WAITING' | 'DECLINED' | 'OVER' | 'DONE';
type Props = {
  token: string;
  start: Step;
  totalFils: number;
  name: string;
  /** Which order, and until when its boxes are held */
  held: string;
  leftMs: number;
  /** Of the shop */
  phone: string;
};

/**
 * Four fields that stay in this browser: they have no name and stand in no form, and only the result is sent, never a
 * digit (NFR-SEC-02).
 */
export function Pay({ token, start, totalFils, name, held, leftMs, phone }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [step, setStep] = useState(start);
  const [busy, setBusy] = useState<'PAY' | 'CASH' | 'CHECKING'>();
  const [error, setError] = useState<ErrorCode>();
  const [number, setNumber] = useState('4242 4242 4242 4242');
  const [isUnknown, setIsUnknown] = useState(false);
  const fields = useRef<HTMLDivElement>(null);
  const cash = useRef<HTMLParagraphElement>(null);
  const focusNumber = () => fields.current?.querySelector('input')?.focus();

  /** Also after two minutes without news: its own page always knows how an order stands. */
  const showOrder = () => router.replace(`/orders/${token}`);
  const settle = (answer: Result<Step>) => {
    if (!answer.ok || answer.data === 'WAITING') return setBusy('CHECKING');
    setStep(answer.data);
    if (answer.data === 'DONE') return showOrder(); // busy until this page is gone
    if (answer.data === 'OVER') focusOn(''); // the whole form goes
    setBusy(undefined);
  };
  const pay = async () => {
    const result = CARDS[number.replaceAll(' ', '')];
    setIsUnknown(!result);
    if (!result) return focusNumber();
    setBusy('PAY');
    setError(undefined);
    settle(await answerOf(finishDemoPayment({ token, result })));
  };
  const payCash = async () => {
    setBusy('CASH');
    setError(undefined);
    const answer = await answerOf(payInCash({ token }));
    // NOT_FOUND: nothing waits for a payment any more, whatever has happened
    if (answer.ok || answer.error.code === 'NOT_FOUND') return ask();
    setBusy(undefined);
    setError(answer.error.code);
  };

  // No answer: nothing is paid a second time, the shop is only asked how it stands
  const ask = async () => settle(await answerOf(getPaymentStep({ token })));
  const isAsking = useRef(false);
  const onTick = useEffectEvent(async () => {
    if (isAsking.current) return;
    isAsking.current = true;
    await ask();
    isAsking.current = false;
  });
  const giveUp = useEffectEvent(showOrder);
  const isChecking = busy === 'CHECKING';
  useEffect(() => {
    if (!isChecking) return;
    const every = setInterval(onTick, 3000);
    const end = setTimeout(giveUp, 120_000);
    return () => {
      clearInterval(every);
      clearTimeout(end);
    };
  }, [isChecking]);

  // What is said in the bar makes it higher, and "Pay in cash instead" may not disappear behind it just then
  useEffect(() => {
    if (step === 'DECLINED' || error) cash.current?.scrollIntoView({ block: 'center' });
  }, [step, error]);

  // The time is over while the page is open
  const onOver = useEffectEvent(async () => {
    if (busy) return;
    const answer = await answerOf(getPaymentStep({ token }));
    if (answer.ok && answer.data !== 'WAITING') settle(answer);
  });
  useEffect(() => {
    const clock = setTimeout(onOver, leftMs + 1000);
    return () => clearTimeout(clock);
  }, [leftMs]);

  if (step === 'OVER') {
    return (
      <>
        <p role="alert">{t('checkout.pay.over')}</p>
        <p>
          <LinkButton href="/cart">{t('checkout.back')}</LinkButton>
        </p>
      </>
    );
  }
  const isDeclined = step === 'DECLINED';
  const another = () => {
    setStep('WAITING');
    setNumber('');
    focusNumber();
  };
  const ltr = (words: ReactNode) => (
    <bdi dir="ltr" className="whitespace-nowrap">
      {words}
    </bdi>
  );
  return (
    <>
      <p>{held}</p>
      <div ref={fields} className="card">
        <Field
          label={t('checkout.pay.number')}
          value={number}
          onChange={({ target }) => setNumber(inFours(target.value))}
          error={isUnknown && t.rich('checkout.pay.onlyTest', { ltr })}
          inputMode="numeric"
          autoComplete="off"
          dir="ltr"
        />
        <Field
          label={t('checkout.pay.expiry')}
          defaultValue="12 / 30"
          inputMode="numeric"
          autoComplete="off"
          dir="ltr"
        />
        <Field label={t('checkout.pay.cvc')} defaultValue="123" inputMode="numeric" autoComplete="off" dir="ltr" />
        <Field label={t('checkout.pay.owner')} defaultValue={name} autoComplete="off" />
      </div>
      <p ref={cash}>
        <TextLink onClick={() => busy || payCash()}>{t('checkout.pay.cash')}</TextLink>
      </p>
      <Bar>
        {(isDeclined || error || isChecking) && (
          <p role="alert" className={`basis-full font-medium ${isChecking ? '' : 'text-danger'}`}>
            {isChecking && t('checkout.pay.checking')}
            {!isChecking &&
              (error
                ? t.rich(`errors.${error}`, { call: (words) => <PhoneLink phone={phone}>{words}</PhoneLink> })
                : t('checkout.pay.declined'))}
          </p>
        )}
        <div className="total">
          <Price fils={totalFils} />
          <small>{t('checkout.sum.total')}</small>
        </div>
        <Button busy={busy !== undefined} onClick={isDeclined ? another : pay}>
          {t(isDeclined ? 'checkout.pay.another' : 'checkout.pay.pay')}
        </Button>
      </Bar>
    </>
  );
}
