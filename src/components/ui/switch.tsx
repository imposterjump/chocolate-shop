import type { ComponentProps } from 'react';
import { typedEarly } from '@/lib/typed-early';

type Props = Omit<ComponentProps<'input'>, 'type' | 'className'> & { label: string; hint?: string };

/** A checkbox that is on or off at once. autoComplete as in OptionRow. */
export function Switch({ label, hint, ...input }: Props) {
  return (
    <label className="switch">
      <span>
        {label}
        {hint && <small className="text-muted block text-[.9375rem]">{hint}</small>}
      </span>
      <input ref={typedEarly} type="checkbox" autoComplete="off" {...input} />
    </label>
  );
}
