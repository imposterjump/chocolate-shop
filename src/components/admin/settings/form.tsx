'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ChoiceCell } from '@/components/ui/choice-cell';
import { Field } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { Emirate } from '@/generated/prisma/enums';
import { goOn } from '@/lib/keyboard';
import { TEXT } from '@/lib/limits';
import { type SettingsFields, wrongIn } from '@/lib/settings';
import { saveSettings } from '@/server/actions/admin/settings';
import { SaveBar } from '../save-bar';
import { useForm } from '../use-form';
import { ClosedDays } from './closed-days';
import { Branches, Extras, Times } from './lists';
import { ARABIC, type Bind, ENGLISH } from './rows';

const EMIRATES = Object.values(Emirate);
const NUMBER = { dir: 'ltr', inputMode: 'numeric', maxLength: 9 } as const;
const PHONE = { dir: 'ltr', type: 'tel', maxLength: 40 };

/** The fields that hold one text */
type Text = { [Key in keyof SettingsFields]: SettingsFields[Key] extends string ? Key : never }[keyof SettingsFields];

type Props = {
  saved: SettingsFields;
  /** How many orders are still to come on a day */
  dueOn: Record<string, number>;
  /** Between the title and the fields */
  children: ReactNode;
};

/** What holds for the whole shop, with one "Save". Only what was touched is sent (FR-ASE-01 to 05, 07). */
export function SettingsForm({ saved, dueOn, children }: Props) {
  const t = useTranslations('admin');
  const nameOf = useTranslations('common.emirate');
  const place = 'unsaved settings';
  const { fields, touched, wasChecked, isFixed, change, submit, bar } = useForm({
    saved,
    shown: saved,
    place,
    name: t('nav.settings'),
  });
  const wrong = wrongIn(touched);
  const isNowhere = wasChecked && Boolean(wrong.emirates);

  const bind: Bind = (name, value, onType) => ({
    name,
    value,
    autoComplete: 'off',
    enterKeyHint: 'next',
    onChange: ({ target }) => onType(target.value),
    error: wasChecked && wrong[name] ? t(`set.wrong.${wrong[name]}`) : undefined,
  });
  const own = (name: Text) => bind(name, fields[name], (text) => change({ [name]: text }));
  const lines = { lines: 6, maxLength: TEXT.about, enterKeyHint: undefined }; // Enter makes a new line there

  return (
    <form onSubmit={(event) => submit(event, wrong, () => saveSettings(touched))} onKeyDown={goOn} noValidate>
      <div className="sheet" inert={isFixed}>
        <div className="sheet-head">
          <h1>{t('nav.settings')}</h1>
        </div>
        {children}
        <div className="grid max-w-[640px] grid-cols-1 gap-11">
          <Switch
            label={t('set.pause')}
            hint={t('set.pauseHint')}
            checked={!fields.acceptingOrders}
            onChange={({ target }) => change({ acceptingOrders: !target.checked })}
          />

          <section>
            <h2>{t('set.delivery')}</h2>
            <div className="divide-hair mt-2 divide-y">
              {EMIRATES.map((emirate) => (
                <Switch
                  key={emirate}
                  name="emirates"
                  label={nameOf(emirate)}
                  checked={fields.emirates.includes(emirate)}
                  onChange={({ target }) => {
                    const chosen = (one: Emirate) => (one === emirate ? target.checked : fields.emirates.includes(one));
                    change({ emirates: EMIRATES.filter(chosen) });
                  }}
                  aria-invalid={isNowhere || undefined}
                  aria-describedby={isNowhere ? 'emirates' : undefined}
                />
              ))}
            </div>
            {isNowhere && (
              <p id="emirates" className="text-danger font-medium">
                {t('set.wrong.emirates')}
              </p>
            )}
            <div className="fields grid-cols-2">
              <Field label={t('set.fee')} {...NUMBER} inputMode="decimal" {...own('deliveryFeeFils')} />
              <Field label={t('set.freeFrom')} {...NUMBER} {...own('freeDeliveryFromItems')} />
            </div>
            <div className="fields">
              <Field label={t('set.ahead')} hint={t('set.aheadHint')} {...NUMBER} {...own('deliveryHoursAhead')} />
            </div>
          </section>

          <section>
            <h2>{t('set.pickup')}</h2>
            <p role="status" className="text-muted mb-3">
              {t(fields.branches.some(({ isActive }) => isActive) ? 'set.pickupHint' : 'set.noBranch')}
            </p>
            <Branches
              rows={fields.branches}
              saved={saved.branches}
              onChange={(branches) => change({ branches })}
              bind={bind}
            />
            <div className="fields mt-6">
              <Field label={t('set.ahead')} {...NUMBER} {...own('pickupHoursAhead')} />
            </div>
          </section>

          <section>
            <h2>{t('set.times')}</h2>
            <p role="status" className={fields.windows.length > 0 ? 'text-muted mb-3' : 'mb-3 font-medium'}>
              {t(fields.windows.length > 0 ? 'set.timesHint' : 'set.noTimes')}
            </p>
            <Times rows={fields.windows} onChange={(windows) => change({ windows })} bind={bind} />
          </section>

          <section>
            <h2>{t('set.closed')}</h2>
            <ClosedDays
              days={fields.closedDays}
              onChange={(closedDays) => change({ closedDays })}
              dueOn={dueOn}
              bind={bind}
            />
          </section>

          <section>
            <h2>{t('set.extras')}</h2>
            <p className="text-muted mb-3">{t('set.extrasHint')}</p>
            <Extras rows={fields.extras} saved={saved.extras} onChange={(extras) => change({ extras })} bind={bind} />
          </section>

          <section>
            <h2>{t('set.shop')}</h2>
            <div className="fields md:grid-cols-2">
              <Field label={t('set.nameEn')} maxLength={TEXT.name} {...ENGLISH} {...own('nameEn')} />
              <Field label={t('set.nameAr')} maxLength={TEXT.name} {...ARABIC} {...own('nameAr')} />
              <Field label={t('set.phone')} {...PHONE} {...own('phone')} />
              <Field label={t('set.whatsapp')} optional {...PHONE} {...own('whatsapp')} />
            </div>
            <div className="fields">
              <Field label={t('set.email')} type="email" dir="ltr" maxLength={254} {...own('email')} />
              <fieldset className="min-w-0">
                <legend className="mb-1.5 text-[.9375rem] font-medium">{t('set.language')}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(['en', 'ar'] as const).map((language) => (
                    <ChoiceCell
                      key={language}
                      name="teamLocale"
                      label={language === 'en' ? 'English' : 'العربية'}
                      checked={fields.teamLocale === language}
                      onChange={() => change({ teamLocale: language })}
                    />
                  ))}
                </div>
              </fieldset>
              <Field label={t('set.trn')} optional hint={t('set.trnHint')} {...NUMBER} maxLength={30} {...own('trn')} />
              <Field label={t('set.licence')} optional dir="ltr" maxLength={TEXT.name} {...own('licence')} />
              <Field label={t('set.aboutEn')} {...ENGLISH} {...own('aboutTextEn')} {...lines} />
              <Field label={t('set.aboutAr')} {...ARABIC} {...own('aboutTextAr')} {...lines} />
            </div>
          </section>
        </div>
      </div>
      <SaveBar {...bar} />
    </form>
  );
}
