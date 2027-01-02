import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { TextLink } from '@/components/ui/link-button';
import { OptionRow } from '@/components/ui/option-row';
import { Price } from '@/components/ui/price';
import type { Quote } from '@/lib/types';
import type { AccountCode } from '@/server/queries/account';
import { CodeWords } from '../account/code-words';
import { Said } from './said';
import type { BadCode } from './sums';

type Props = {
  codes: AccountCode[];
  quote?: Quote;
  /** The one that counts, or is being asked about */
  code: string;
  isAsking: boolean;
  /** The last one that did not work */
  bad?: BadCode;
  /** That is why the order was not placed, so "Place order" leads here */
  isRefused: boolean;
  now: Date;
  onUse: (code: string) => void;
};

/** The codes of the account that fit this cart, before the first question: further down nobody finds them (FR-DSC-02). */
export function Mine({ codes, quote, code, isAsking, bad, isRefused, now, onUse }: Props) {
  const t = useTranslations('account.codes');
  const pressed = useRef(''); // which one: the amount of the code before is drawn anew while this one is asked about
  return (
    <div className="own-codes">
      {codes.map((mine) => {
        const isUsed = code !== '' && quote?.code?.code === mine.code && !quote.code.failure;
        return (
          <OptionRow
            key={mine.id}
            label={<b dir="ltr">{mine.code}</b>}
            hint={
              bad?.code === mine.code ? (
                <span
                  role="alert"
                  data-wrong={isRefused || undefined}
                  tabIndex={-1}
                  className="font-medium text-danger"
                >
                  <Said {...bad.why} now={now} />
                </span>
              ) : (
                <CodeWords code={mine} now={now} />
              )
            }
            end={
              isUsed ? (
                // What was pressed is gone, so the focus goes on to what it has brought
                <span
                  tabIndex={-1}
                  ref={(end) => {
                    if (!end || pressed.current !== mine.code) return;
                    pressed.current = '';
                    end.focus({ preventScroll: true });
                  }}
                >
                  <Price fils={-quote.discountFils} />
                </span>
              ) : (
                quote && (
                  <TextLink
                    busy={isAsking && code === mine.code}
                    onClick={() => {
                      pressed.current = mine.code;
                      onUse(mine.code);
                    }}
                  >
                    {t('use')}
                  </TextLink>
                )
              )
            }
          />
        );
      })}
    </div>
  );
}
