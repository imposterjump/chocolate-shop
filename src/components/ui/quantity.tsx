import { useTranslations } from 'next-intl';

type Props = {
  value: number;
  max: number;
  onChange: (value: number) => void;
  /** Plus was pressed although there is no more. Say why */
  onLimit: () => void;
};

export function Quantity({ value, max, onChange, onLimit }: Props) {
  const t = useTranslations('common.step');
  return (
    <fieldset aria-label={t('quantity')} className="inline-flex min-w-0 items-center tabular-nums">
      <button
        type="button"
        aria-label={t('less')}
        aria-disabled={value <= 1 || undefined}
        onClick={() => value > 1 && onChange(value - 1)}
        className="size-11 text-xl leading-none aria-disabled:opacity-45"
      >
        −
      </button>
      <output className="min-w-[1.6em] text-center font-medium">{value}</output>
      <button
        type="button"
        aria-label={t('more')}
        onClick={() => (value < max ? onChange(value + 1) : onLimit())}
        className="size-11 text-xl leading-none"
      >
        +
      </button>
    </fieldset>
  );
}
