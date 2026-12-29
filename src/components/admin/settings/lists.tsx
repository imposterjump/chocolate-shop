import { useLocale, useTranslations } from 'next-intl';
import { Field } from '@/components/ui/field';
import { Price } from '@/components/ui/price';
import { Switch } from '@/components/ui/switch';
import { readClock, showClock } from '@/lib/dates';
import { nameIn, readPrice } from '@/lib/item';
import { newKey } from '@/lib/key';
import { ROWS_MAX, TEXT, TIMES_MAX } from '@/lib/limits';
import type { SettingsFields } from '@/lib/settings';
import { ARABIC, type Bind, ENGLISH, Rows } from './rows';

type Props<Block extends 'branches' | 'windows' | 'extras'> = {
  rows: SettingsFields[Block];
  onChange: (rows: SettingsFields[Block]) => void;
  /** Those that the shop has already */
  saved: SettingsFields[Block];
  bind: Bind;
};

export function Branches({ rows, onChange, saved, bind }: Props<'branches'>) {
  const t = useTranslations('admin');
  const locale = useLocale();
  return (
    <Rows
      name="branches"
      {...{ rows, onChange, bind }}
      say={(row) => ({
        title: nameIn(locale, row, ''),
        hint: row.isActive ? (locale === 'ar' ? row.addressAr : row.addressEn) : t('set.closedBranch'),
      })}
      canRemove={({ id }) => !saved.some((row) => row.id === id)}
      add={t('set.addBranch')}
      max={ROWS_MAX}
      newRow={() => ({ id: newKey(), nameEn: '', nameAr: '', addressEn: '', addressAr: '', isActive: true })}
    >
      {({ isActive }, own, change) => (
        <>
          <div className="fields mt-0 md:grid-cols-2">
            <Field label={t('edit.nameEn')} maxLength={TEXT.name} {...ENGLISH} {...own('nameEn')} />
            <Field label={t('edit.nameAr')} maxLength={TEXT.name} {...ARABIC} {...own('nameAr')} />
          </div>
          <Field label={t('set.addressEn')} maxLength={TEXT.line} {...ENGLISH} {...own('addressEn')} />
          <Field label={t('set.addressAr')} maxLength={TEXT.line} {...ARABIC} {...own('addressAr')} />
          <Switch
            label={t('set.openBranch')}
            hint={t('set.openBranchHint')}
            checked={isActive}
            onChange={({ target }) => change({ isActive: target.checked })}
          />
        </>
      )}
    </Rows>
  );
}

export function Times({ rows, onChange, bind }: Omit<Props<'windows'>, 'saved'>) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <Rows
      name="windows"
      {...{ rows, onChange, bind }}
      say={({ from, to, maxOrders }) => {
        const [start, end] = [readClock(from), readClock(to)];
        return {
          title:
            start === null || end === null
              ? ''
              : t('common.when.range', { from: showClock(start, locale), to: showClock(end, locale) }),
          hint: maxOrders ? t('admin.set.most', { count: maxOrders }) : t('admin.set.noLimit'),
        };
      }}
      canRemove={() => true}
      add={t('admin.set.addTime')}
      max={TIMES_MAX}
      newRow={() => ({ id: newKey(), from: '', to: '', maxOrders: '' })}
    >
      {(_, own) => (
        <>
          <div className="fields mt-0 grid-cols-2">
            <Field type="time" label={t('admin.set.from')} dir="ltr" {...own('from')} />
            <Field type="time" label={t('admin.set.to')} dir="ltr" {...own('to')} />
          </div>
          <Field
            label={t('admin.set.perTime')}
            hint={t('admin.set.perTimeHint')}
            inputMode="numeric"
            dir="ltr"
            maxLength={9}
            {...own('maxOrders')}
          />
        </>
      )}
    </Rows>
  );
}

export function Extras({ rows, onChange, saved, bind }: Props<'extras'>) {
  const t = useTranslations('admin');
  const locale = useLocale();
  return (
    <Rows
      name="extras"
      {...{ rows, onChange, bind }}
      say={(row) => {
        const fils = readPrice(row.priceFils);
        return {
          title: nameIn(locale, row, ''),
          hint: row.isAvailable ? fils !== null && <Price fils={fils} /> : t('set.notOffered'),
        };
      }}
      canRemove={({ id }) => !saved.some((row) => row.id === id)}
      add={t('set.addExtra')}
      max={ROWS_MAX}
      newRow={() => ({
        id: newKey(),
        nameEn: '',
        nameAr: '',
        isAvailable: true,
        priceFils: '',
        promptEn: '',
        promptAr: '',
      })}
    >
      {({ isAvailable }, own, change) => (
        <>
          <div className="fields mt-0 md:grid-cols-2">
            <Field label={t('edit.nameEn')} maxLength={TEXT.itemName} {...ENGLISH} {...own('nameEn')} />
            <Field label={t('edit.nameAr')} maxLength={TEXT.itemName} {...ARABIC} {...own('nameAr')} />
          </div>
          <Field label={t('set.price')} inputMode="decimal" dir="ltr" maxLength={20} {...own('priceFils')} />
          <Field label={t('set.askEn')} optional maxLength={TEXT.sentence} {...ENGLISH} {...own('promptEn')} />
          <Field label={t('set.askAr')} optional maxLength={TEXT.sentence} {...ARABIC} {...own('promptAr')} />
          <Switch
            label={t('set.offered')}
            checked={isAvailable}
            onChange={({ target }) => change({ isAvailable: target.checked })}
          />
        </>
      )}
    </Rows>
  );
}
