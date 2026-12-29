import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { TextLink } from '@/components/ui/link-button';
import { OptionRow } from '@/components/ui/option-row';
import { Price } from '@/components/ui/price';
import { Skeleton } from '@/components/ui/skeleton';
import type { Quote } from '@/lib/types';
import type { AccountCode } from '@/server/queries/account';
import { CodeWords } from '../account/code-words';
import { Row } from '../row';
import { Code } from './code';
import { Said } from './said';
import type { Refused } from './use-order';

export type BadCode = { code: string; why: Refused };

type Props = {
  quote?: Quote;
  isPickup: boolean;
  /** The one that counts, or is being asked about */
  code: string;
  isAsking: boolean;
  /** Those of the account, if somebody is signed in */
  codes: AccountCode[];
  /** The last one that did not work */
  bad?: BadCode;
  now: Date;
  onCode: (code: string) => void;
};

/** The discount code, and how the total is made up, told once and only here (FR-CHK-07, 08). */
export function Sums({ quote, isPickup, code, isAsking, codes, bad, now, onCode }: Props) {
  const t = useTranslations();
  const isReduced = code !== '' && quote?.code != null && !quote.code.failure;
  const isNothing = quote?.itemCount === 0; // everything is sold out
  const box = useRef<HTMLDivElement>(null);
  const isPressed = useRef(false);
  const press = (code: string) => {
    isPressed.current = true;
    onCode(code);
  };
  // What was pressed goes away, so the focus goes on to what stands there instead
  // biome-ignore lint/correctness/useExhaustiveDependencies: these two are the answer to a press
  useEffect(() => {
    if (!isPressed.current) return;
    isPressed.current = false;
    box.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"], [tabindex], button')
      ?.focus({ preventScroll: true });
  }, [isReduced, bad]);

  const price = (fils?: number) =>
    fils === undefined ? <Skeleton className="inline-block h-4 w-12" /> : <Price fils={fils} />;
  return (
    <div ref={box} className="grid gap-2">
      {!isReduced && (
        <div className="mb-3">
          {codes.map((mine) => {
            const { minSubtotalFils: minFils } = mine;
            const missingFils = minFils - (quote?.subtotalFils ?? 0);
            return (
              <OptionRow
                key={mine.id}
                label={<b dir="ltr">{mine.code}</b>}
                hint={
                  quote && missingFils > 0 ? (
                    <Said code="CODE_MIN_SUBTOTAL" details={{ minFils, missingFils }} now={now} />
                  ) : (
                    <CodeWords code={mine} now={now} />
                  )
                }
                end={
                  quote &&
                  missingFils <= 0 && <TextLink onClick={() => press(mine.code)}>{t('account.codes.use')}</TextLink>
                }
              />
            );
          })}
          <Code
            tried={bad?.code ?? ''}
            error={
              code === '' &&
              bad && (
                <span role="alert">
                  <Said {...bad.why} now={now} />
                </span>
              )
            }
            busy={code !== '' && isAsking}
            onApply={press}
          />
        </div>
      )}
      {!isNothing && <Row label={t('checkout.sum.subtotal')}>{price(quote?.subtotalFils)}</Row>}
      {isReduced && !isNothing && (
        <Row
          label={
            // Not on "Remove": whoever presses Enter twice would take it away again
            <span tabIndex={-1} className="flex gap-3">
              {t('checkout.sum.discount')}
              <TextLink onClick={() => press('')}>{t('common.do.remove')}</TextLink>
            </span>
          }
        >
          <Price fils={-quote.discountFils} />
        </Row>
      )}
      {!isNothing && (
        <Row label={t(isPickup ? 'checkout.way.pickup' : 'checkout.sum.delivery')}>
          {price(isPickup ? 0 : quote?.feeIfDeliveredFils)}
        </Row>
      )}
    </div>
  );
}
