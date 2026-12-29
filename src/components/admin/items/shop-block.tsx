import { useLocale, useTranslations } from 'next-intl';
import { Field } from '@/components/ui/field';
import { OptionRow, Options } from '@/components/ui/option-row';
import { Switch } from '@/components/ui/switch';
import type { Allergen } from '@/generated/prisma/enums';
import type { missingIn } from '@/lib/item';
import { STAGE_PLACES } from '@/lib/limits';
import { slugify } from '@/lib/slug';
import { listWords } from '@/lib/words';
import type { Change, Fields, Wrong } from './fields';

const ALLERGENS: Allergen[] = ['GLUTEN', 'MILK', 'EGGS', 'NUTS', 'PEANUTS', 'SOY', 'SESAME'];
const NAMES = {
  nameEn: 'nameEn',
  nameAr: 'nameAr',
  descriptionEn: 'textEn',
  descriptionAr: 'textAr',
  priceFils: 'needPrice',
} as const;

type Props = {
  fields: Fields;
  wrong: Wrong;
  onChange: Change;
  missing: ReturnType<typeof missingIn>;
  /** Who stands on a place of the landing page now, by its number */
  places: Record<number, string>;
  /** Where this one stands until it is saved */
  placeNow: number | null;
  coverIsCutout: boolean;
  /** Links to the page of this chocolate may be around already */
  hasNewAddress: boolean;
};

/** Whether it is in the shop, where, and what customers read about it. */
export function ShopBlock({ fields, wrong, onChange, missing, places, placeNow, coverIsCutout, hasNewAddress }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const locale = useLocale();
  const { isVisible, stagePosition, hasPlaque, allergens, photos } = fields;
  const other = stagePosition !== placeNow && places[stagePosition ?? 0];

  return (
    <section>
      <h2>{t('edit.shop')}</h2>
      <div className="fields max-w-[640px]">
        <div>
          <Switch
            name="isVisible"
            label={t('edit.visible')}
            checked={isVisible}
            onChange={({ target }) => onChange({ isVisible: target.checked })}
            aria-invalid={wrong.isVisible && true}
            aria-describedby="visible"
          />
          <p id="visible" className={wrong.isVisible ? 'text-danger font-medium' : 'text-muted'}>
            {missing.length > 0
              ? t('edit.missing', {
                  list: listWords(
                    missing.map((field) => t(`edit.${NAMES[field]}`)),
                    locale,
                  ),
                })
              : photos.length === 0 && t('edit.noPhoto')}
          </p>
        </div>

        <Options question={t('edit.landing')}>
          {!coverIsCutout && <p className="text-muted pb-3">{t('edit.landingNeedsCut')}</p>}
          {[null, ...Array.from({ length: STAGE_PLACES }, (_, i) => i + 1)].map((place) => (
            <OptionRow
              key={place}
              type="radio"
              name="stagePosition"
              label={place ? t('items.place', { number: place }) : t('edit.landingNone')}
              end={place && <span className="text-muted">{places[place]}</span>}
              checked={place === stagePosition}
              onChange={() => onChange({ stagePosition: place })}
            />
          ))}
          <p role="status" className="text-muted not-empty:py-3">
            {other &&
              (placeNow
                ? t('edit.landingSwap', { name: other, number: placeNow })
                : t('edit.landingOut', { name: other }))}
          </p>
        </Options>

        <Switch
          label={t('edit.plaque')}
          checked={hasPlaque}
          onChange={({ target }) => onChange({ hasPlaque: target.checked })}
        />

        <fieldset className="min-w-0">
          <legend className="mb-2 font-medium">{t('edit.allergens')}</legend>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(max(8rem,22%),1fr))] gap-x-5">
            {ALLERGENS.map((one) => (
              <OptionRow
                key={one}
                type="checkbox"
                label={common(`allergen.${one}`)}
                checked={allergens.includes(one)}
                onChange={({ target }) =>
                  onChange({
                    allergens: ALLERGENS.filter((other) =>
                      other === one ? target.checked : allergens.includes(other),
                    ),
                  })
                }
              />
            ))}
          </div>
        </fieldset>

        <Field
          name="weeks"
          label={t('edit.weeks')}
          inputMode="numeric"
          dir="ltr"
          autoComplete="off"
          enterKeyHint="next"
          value={fields.weeks}
          onChange={({ target }) => onChange({ weeks: target.value })}
          error={wrong.weeks && t('edit.weeksBad')}
        />
        <Field
          name="slug"
          label={t('edit.address')}
          dir="ltr"
          lang="en"
          autoComplete="off"
          enterKeyHint="next"
          autoCapitalize="none"
          spellCheck={false}
          value={fields.slug}
          onChange={({ target }) => onChange({ slug: target.value })}
          onBlur={() => (fields.slug || fields.nameEn) && onChange({ slug: slugify(fields.slug || fields.nameEn) })}
          hint={hasNewAddress ? t('edit.addressHint') : undefined}
        />
      </div>
    </section>
  );
}
