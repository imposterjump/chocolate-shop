import type { ComponentProps, MouseEvent } from 'react';
import { typedEarly } from '@/lib/typed-early';

type Props = Omit<ComponentProps<'input'>, 'type' | 'className'> & {
  label: string;
  /** For a day: "Today" or its name. The date below it is larger then */
  above?: string;
  /** Why it cannot be chosen, in one word */
  reason?: string;
};

const stay = (event: MouseEvent) => event.preventDefault();
const nothing = () => {};

/** A day, a time, an emirate. One that cannot be chosen is still reached with the keys, so that its reason is read out. */
export function ChoiceCell({ label, above, reason, onChange, ...input }: Props) {
  return (
    <label className={above ? 'cell [--cell-h:72px]' : 'cell'}>
      <input
        ref={typedEarly}
        type="radio"
        autoComplete="off" // see OptionRow
        {...input}
        className="sr-only"
        aria-disabled={reason ? true : undefined}
        onClick={reason ? stay : undefined}
        onChange={reason ? nothing : onChange}
      />
      {above && <small className="text-muted text-sm">{above}</small>}
      <span className={above && 'font-medium text-[1.0625rem]'}>{label}</span>
      {reason && <small className="text-muted text-sm">{reason}</small>}
    </label>
  );
}
