import type { ComponentProps, ReactNode } from 'react';
import { typedEarly } from '@/lib/typed-early';

type RowProps = Omit<ComponentProps<'input'>, 'type' | 'className'> & {
  /** Left out when there is nothing to choose: then it is just a line */
  type?: 'radio' | 'checkbox';
  label: ReactNode;
  hint?: ReactNode;
  /** A price, or why it cannot be chosen */
  end?: ReactNode;
};

/** One row with its control, name and price. The whole row can be pressed. */
export function OptionRow({ type, label, hint, end, ...input }: RowProps) {
  const Row = type ? 'label' : 'div';
  return (
    <Row className="option">
      {/* off: after Back the browser would put back an earlier choice that React does not know */}
      {type && <input ref={typedEarly} type={type} autoComplete="off" {...input} />}
      <span>
        {label}
        {hint && <small className="text-muted wrap-anywhere block text-[.9375rem]">{hint}</small>}
      </span>
      {end && <span>{end}</span>}
    </Row>
  );
}

type OptionsProps = {
  question: ReactNode;
  /** What to know before one chooses */
  hint?: ReactNode;
  cells?: boolean;
  children: ReactNode;
};

/** Rows that answer one question. With cells they stand side by side on phones, so that all are seen at once. */
export function Options({ question, hint, cells, children }: OptionsProps) {
  return (
    <fieldset className="min-w-0">
      <legend className={cells ? 'mb-2 font-medium max-md:sr-only' : 'mb-2 font-medium'}>{question}</legend>
      {hint && <div className="mb-3">{hint}</div>}
      <div className={cells ? 'option-cells' : 'border-hair border-b'}>{children}</div>
    </fieldset>
  );
}
