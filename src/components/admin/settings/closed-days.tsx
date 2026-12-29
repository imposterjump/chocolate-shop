import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { Field } from '@/components/ui/field';
import { CLOSED_DAYS_MAX } from '@/lib/limits';
import type { Bind } from './rows';

type Props = {
  days: string[];
  onChange: (days: string[]) => void;
  /** How many orders are still to come on a day */
  dueOn: Record<string, number>;
  bind: Bind;
};

/** Days on which nobody comes. Before saving it says how many orders one of them already has. */
export function ClosedDays({ days, onChange, dueOn, bind }: Props) {
  const t = useTranslations();
  const adding = useRef<HTMLButtonElement>(null);
  return (
    <div>
      {days.map((day, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a day that is being typed has no name yet, and the order stays
        <div key={i} className="border-hair flex items-end gap-4 border-b py-3">
          <div className="min-w-0 flex-1">
            <Field
              type="date"
              label={t('admin.set.day')}
              dir="ltr"
              autoFocus={day === ''}
              hint={dueOn[day] ? t('admin.set.due', { count: dueOn[day] }) : undefined}
              {...bind(`closedDays.${i}`, day, (typed) => onChange(days.with(i, typed)))}
            />
          </div>
          <button
            type="button"
            className="text-link mb-3 min-w-6"
            onClick={() => {
              onChange(days.filter((_, other) => other !== i));
              adding.current?.focus();
            }}
          >
            {t('common.do.remove')}
          </button>
        </div>
      ))}
      {days.length < CLOSED_DAYS_MAX && (
        <button ref={adding} type="button" className="text-link mt-3" onClick={() => onChange([...days, ''])}>
          {t('admin.set.addClosed')}
        </button>
      )}
    </div>
  );
}
