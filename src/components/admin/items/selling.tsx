import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/field';
import type { Change, Fields, Wrong } from './fields';

type Props = {
  fields: Fields;
  wrong: Wrong;
  onChange: Change;
  /** What the shop has, when somebody else has saved another number meanwhile */
  stockNow?: number;
};

/** Price and stock. Numbers are typed as text, so that Arabic digits and a comma are understood too. */
export function Selling({ fields, wrong, onChange, stockNow }: Props) {
  const t = useTranslations('admin.edit');
  const number = (
    name: 'price' | 'oldPrice' | 'stock' | 'lowStockAt',
    label: string,
    inputMode: 'decimal' | 'numeric',
  ) => (
    <Field
      name={name}
      label={label}
      inputMode={inputMode}
      dir="ltr"
      autoComplete="off"
      enterKeyHint="next"
      value={fields[name]}
      onChange={({ target }) => onChange({ [name]: target.value })}
      hint={name === 'stock' && stockNow !== undefined ? t('stockNow', { count: stockNow }) : undefined}
      error={wrong[name] && t(wrong[name], { list: '' })}
    />
  );
  return (
    <section>
      <h2>{t('selling')}</h2>
      <div className="fields grid-cols-2 md:grid-cols-4">
        {number('price', t('price'), 'decimal')}
        {number('oldPrice', t('oldPrice'), 'decimal')}
        {number('stock', t('inStock'), 'numeric')}
        {number('lowStockAt', t('warnAt'), 'numeric')}
      </div>
    </section>
  );
}
