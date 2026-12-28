import { useTranslations } from 'next-intl';

type Props = { value: number; max: number; onChange: (value: number) => void };

/** Whoever uses it says why there cannot be more, as soon as value is max. */
export function Quantity({ value, max, onChange }: Props) {
  const t = useTranslations('common.step');
  return (
    <fieldset aria-label={t('quantity')} className="inline-flex min-w-0 items-center tabular-nums">
      <button
        type="button"
        aria-label={t('less')}
        aria-disabled={value <= 1 || undefined}
        onClick={() => value > 1 && onChange(value - 1)}
        className="size-11 pb-1.25 text-xl leading-none aria-disabled:opacity-45"
      >
        −
      </button>
      <output className="min-w-[1.6em] text-center font-medium">{value}</output>
      <button
        type="button"
        aria-label={t('more')}
        aria-disabled={value >= max || undefined}
        onClick={() => value < max && onChange(value + 1)}
        className="size-11 pb-1.25 text-xl leading-none aria-disabled:opacity-45"
      >
        +
      </button>
    </fieldset>
  );
}
