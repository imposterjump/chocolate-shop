import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { Fold } from '@/components/ui/fold';
import { OptionRow } from '@/components/ui/option-row';
import { Price } from '@/components/ui/price';
import { CARD_TEXT_MAX } from '@/lib/limits';
import { showOpened } from '@/lib/opened';
import { Plaque } from './plaque';

/** A ribbon, a card … With a question if the customer can write something for it */
export type GiftExtra = { id: string; name: string; priceFils: number; question: string | null };
/** What is chosen: the name in chocolate, and the text of every extra, empty if there is none */
export type Wishes = { name: string; extras: Record<string, string> };

type Props = {
  hasPlaque: boolean;
  extras: GiftExtra[];
  /** What is inside, in one line */
  hint: string;
  wishes: Wishes;
  onChange: (how: (before: Wishes) => Partial<Wishes>) => void;
  isOpen: boolean;
};

/** "Make it a gift", closed until somebody asks for it. */
export function Gift({ hasPlaque, extras, hint, wishes, onChange, isOpen }: Props) {
  const t = useTranslations('item');
  if (!hasPlaque && extras.length === 0) return null;

  const write = (id: string, text: string) => onChange(({ extras }) => ({ extras: { ...extras, [id]: text } }));
  /** Ticked before the page knew what waits in this tab, it keeps its text */
  const take = (id: string) => onChange(({ extras }) => ({ extras: { [id]: '', ...extras } }));
  const leaveOut = (id: string) => onChange(({ extras: { [id]: _, ...others } }) => ({ extras: others }));

  return (
    <Fold title={t('gift')} hint={hint} isOpen={isOpen}>
      {hasPlaque && <Plaque value={wishes.name} onChange={(name) => onChange(() => ({ name }))} />}
      {extras.map(({ id, name, priceFils, question }) => {
        const text = wishes.extras[id];
        return (
          <Fragment key={id}>
            <OptionRow
              type="checkbox"
              label={name}
              end={<Price fils={priceFils} />}
              checked={text !== undefined}
              onChange={({ target }) => {
                if (!target.checked) return leaveOut(id);
                take(id);
                if (question) showOpened(target);
              }}
            />
            {question && text !== undefined && (
              <div className="pt-0.5 pb-4">
                <textarea
                  className="input"
                  aria-label={question}
                  placeholder={question}
                  maxLength={CARD_TEXT_MAX}
                  value={text}
                  onChange={({ target }) => write(id, target.value)}
                />
              </div>
            )}
          </Fragment>
        );
      })}
    </Fold>
  );
}
