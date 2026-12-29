import { useTranslations } from 'next-intl';

type StepProps = { by: 1 | -1; isOff: boolean; onClick: () => void };

/** One more or one less. */
export function Step({ by, isOff, onClick }: StepProps) {
  const t = useTranslations('common.step');
  return (
    <button
      type="button"
      aria-label={t(by > 0 ? 'more' : 'less')}
      aria-disabled={isOff || undefined}
      onClick={() => isOff || onClick()}
      className="size-11 pb-1.25 text-xl leading-none aria-disabled:opacity-45"
    >
      {by > 0 ? '+' : '−'}
    </button>
  );
}

type Props = { value: number; min?: number; max: number; onChange: (value: number) => void };

/** Whoever uses it says why there cannot be more, as soon as value is max. */
export function Quantity({ value, min = 1, max, onChange }: Props) {
  const t = useTranslations('common.step');
  return (
    <fieldset aria-label={t('quantity')} className="inline-flex min-w-0 items-center tabular-nums">
      <Step by={-1} isOff={value <= min} onClick={() => onChange(value - 1)} />
      <output className="min-w-[1.6em] text-center font-medium">{value}</output>
      <Step by={1} isOff={value >= max} onClick={() => onChange(value + 1)} />
    </fieldset>
  );
}
