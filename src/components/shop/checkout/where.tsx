import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { ChoiceCell } from '@/components/ui/choice-cell';
import { Field } from '@/components/ui/field';
import { TextLink } from '@/components/ui/link-button';
import { OptionRow, Options } from '@/components/ui/option-row';
import type { Emirate } from '@/generated/prisma/enums';
import { TEXT } from '@/lib/limits';
import { mapLink } from '@/lib/map';
import type { Branch, Part } from './part';
import { Wrong } from './wrong';

/** The only one is no choice, unless another one was chosen before. Then it stays one: what is pressed does not go away. */
function useIsChoice(count: number, news: ReactNode) {
  const [hadNews, setHadNews] = useState(false);
  if (news && !hadNews) setHadNews(true);
  return count > 1 || hadNews;
}

/** "Where should it go?" news: what was chosen is not offered any more, so it has to be chosen again. */
export function Address({
  draft,
  change,
  missing,
  leave,
  emirates,
  news,
}: Part & { emirates: Emirate[]; news: ReactNode }) {
  const t = useTranslations();
  const [hasNote, setHasNote] = useState(draft.note !== '');
  const isChoice = useIsChoice(emirates.length, news);
  const isMany = emirates.length % 3 === 0 || emirates.length === 5; // three in a row, so that none is left alone
  return (
    <section>
      <h2 className="display">{t('checkout.where.title')}</h2>
      {news && <Wrong>{news}</Wrong>}
      {!isChoice ? (
        emirates.map((emirate) => <p key={emirate}>{t(`common.emirate.${emirate}`)}</p>)
      ) : (
        <fieldset className="flex min-w-0 flex-wrap gap-2">
          <legend className="sr-only">{t('checkout.where.emirate')}</legend>
          {emirates.map((emirate) => (
            <div key={emirate} className={`grid grow ${isMany ? 'basis-[30%]' : 'basis-[40%] md:basis-[22%]'}`}>
              <ChoiceCell
                name="emirate"
                label={t(`common.emirate.${emirate}`)}
                checked={draft.emirate === emirate}
                onChange={() => change({ emirate })}
              />
            </div>
          ))}
        </fieldset>
      )}
      <div className="to-fill">
        <Field
          label={t('checkout.where.area')}
          value={draft.area}
          onChange={({ target }) => change({ area: target.value })}
          onBlur={() => leave('area')}
          error={missing('area')}
          maxLength={TEXT.area}
          autoComplete="address-level2"
          enterKeyHint="next"
        />
        <Field
          label={t('checkout.where.line')}
          value={draft.line}
          onChange={({ target }) => change({ line: target.value })}
          onBlur={() => leave('line')}
          error={missing('line')}
          maxLength={TEXT.line}
          autoComplete="address-line1"
          enterKeyHint="next"
        />
        <div className="full">
          {hasNote ? (
            <Field
              label={t('checkout.where.note')}
              value={draft.note}
              onChange={({ target }) => change({ note: target.value })}
              maxLength={TEXT.note}
              autoComplete="off"
              enterKeyHint="next"
              autoFocus={draft.note === ''}
            />
          ) : (
            <TextLink onClick={() => setHasNote(true)}>{t('checkout.where.addNote')}</TextLink>
          )}
        </div>
      </div>
    </section>
  );
}

/** "Which branch?": nothing to type. None is chosen, because the wrong branch would cost a trip. */
export function Branches({ draft, change, missing, branches, news }: Part & { branches: Branch[]; news: ReactNode }) {
  const t = useTranslations();
  const wrong = news || missing('branchId');
  const isChoice = useIsChoice(branches.length, news);
  return (
    <section>
      <Options
        question={
          <h2 className="display">{t(isChoice ? 'checkout.where.titleBranches' : 'checkout.where.titlePickup')}</h2>
        }
        hint={wrong && <Wrong>{wrong}</Wrong>}
      >
        {branches.map(({ id, name, address }) => (
          <OptionRow
            key={id}
            {...(isChoice && {
              type: 'radio' as const,
              name: 'branch',
              checked: draft.branchId === id,
              onChange: () => change({ branchId: id }),
            })}
            label={name}
            hint={address}
            end={
              <a href={mapLink(address)} target="_blank" rel="noreferrer" className="text-link">
                {t('common.do.map')}
              </a>
            }
          />
        ))}
      </Options>
      <p className="mt-4 text-muted">{t('checkout.where.bring')}</p>
    </section>
  );
}
