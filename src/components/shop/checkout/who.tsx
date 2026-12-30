import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/field';
import { OptionRow } from '@/components/ui/option-row';
import { TEXT } from '@/lib/limits';
import { showOpened } from '@/lib/opened';
import type { Part } from './part';

/** "Your details". Whoever comes to the branch needs no recipient: the order number is enough there. */
export function Who({ draft, change, missing, leave }: Part) {
  const t = useTranslations('checkout.who');
  const phone = { type: 'tel', dir: 'ltr', maxLength: 40, enterKeyHint: 'next' } as const;
  return (
    <section>
      <h2 className="display">{t('title')}</h2>
      <div className="to-fill">
        <div className="full">
          <Field
            label={t('name')}
            value={draft.name}
            onChange={({ target }) => change({ name: target.value })}
            onBlur={() => leave('name')}
            error={missing('name')}
            maxLength={TEXT.name}
            autoComplete="name"
            enterKeyHint="next"
          />
        </div>
        <Field
          {...phone}
          label={t('mobile')}
          value={draft.phone}
          onChange={({ target }) => change({ phone: target.value })}
          onBlur={() => leave('phone')}
          error={missing('phone')}
          autoComplete="tel"
        />
        <Field
          label={t('email')}
          value={draft.email}
          onChange={({ target }) => change({ email: target.value })}
          onBlur={() => leave('email')}
          error={missing('email')}
          maxLength={254}
          type="email"
          dir="ltr"
          autoComplete="email"
          enterKeyHint="next"
        />
      </div>
      {!draft.isPickup && (
        <>
          <div className="mt-4.5 border-hair border-b">
            <OptionRow
              type="checkbox"
              label={t('other')}
              checked={draft.isForOther}
              onChange={({ target }) => {
                change({ isForOther: target.checked });
                if (target.checked) showOpened(target);
              }}
            />
          </div>
          {draft.isForOther && (
            <div className="to-fill">
              <Field
                label={t('otherName')}
                value={draft.otherName}
                onChange={({ target }) => change({ otherName: target.value })}
                onBlur={() => leave('otherName')}
                error={missing('otherName')}
                maxLength={TEXT.name}
                autoComplete="off"
                enterKeyHint="next"
              />
              <Field
                {...phone}
                label={t('otherMobile')}
                value={draft.otherPhone}
                onChange={({ target }) => change({ otherPhone: target.value })}
                onBlur={() => leave('otherPhone')}
                error={missing('otherPhone')}
                autoComplete="off"
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
