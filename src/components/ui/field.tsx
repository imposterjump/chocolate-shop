import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { typedEarly } from '@/lib/typed-early';
import { Icon } from './icon';

type Props = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  label: string;
  /** More than one line of text */
  lines?: number;
  optional?: boolean;
  hint?: string;
  /** What to do now, not what is wrong */
  error?: ReactNode;
};

export function Field({ label, lines, optional, hint, error, ...rest }: Props) {
  const t = useTranslations('common');
  const id = useId();
  const about = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  const input = {
    ...rest,
    id,
    className: 'input',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': about || undefined,
  };
  return (
    <div className="grid grid-cols-1 content-start gap-1.5 text-[.9375rem]">
      <label htmlFor={id} className="font-medium">
        {label}
        {optional && <small className="text-muted text-sm font-normal">{` (${t('optional')})`}</small>}
      </label>
      {lines ? (
        <textarea ref={typedEarly} {...(input as ComponentProps<'textarea'>)} rows={lines} />
      ) : (
        <input ref={typedEarly} {...input} />
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-2 text-danger leading-normal font-medium">
          <Icon name="warn" className="mt-[3px] size-[18px]" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
