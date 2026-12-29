import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Fold } from '@/components/ui/fold';

export const ARABIC = { dir: 'rtl', lang: 'ar' };
export const ENGLISH = { dir: 'ltr', lang: 'en' };

/** What a field of the form needs, apart from its label. */
export type Bind = (
  name: string,
  value: string,
  onType: (text: string) => void,
) => {
  name: string;
  value: string;
  autoComplete: 'off';
  enterKeyHint: 'next';
  onChange: (event: { target: { value: string } }) => void;
  error: string | undefined;
};

type Props<Row extends { id: string }> = {
  /** Of the block, the names of its fields begin with it */
  name: string;
  rows: Row[];
  onChange: (rows: Row[]) => void;
  /** What a closed row says */
  say: (row: Row) => { title: string; hint: ReactNode };
  /** "Remove" is only for what no order can need any more */
  canRemove: (row: Row) => boolean;
  add: string;
  max: number;
  newRow: () => Row;
  bind: Bind;
  children: (
    row: Row,
    own: (field: keyof Row & string) => ReturnType<Bind>,
    change: (news: Partial<Row>) => void,
  ) => ReactNode;
};

/** Branches, times and extras: one line each, which opens to be changed. */
export function Rows<Row extends { id: string }>(props: Props<Row>) {
  const { name, rows, onChange, say, canRemove, add, max, newRow, bind, children } = props;
  const t = useTranslations();
  const [added, setAdded] = useState<string>();
  const adding = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (added) list.current?.querySelector<HTMLElement>('.fold:last-child .input')?.focus();
  }, [added]);
  return (
    <div>
      <div ref={list} className="[&>.fold+.fold]:border-t-0">
        {rows.map((row, i) => {
          const change = (news: Partial<Row>) =>
            onChange(rows.map((other) => (other === row ? { ...row, ...news } : other)));
          const { title, hint } = say(row);
          return (
            <Fold key={row.id} title={title || t('admin.set.new')} hint={hint} isOpen={row.id === added}>
              <div className="fields mt-1 pb-5">
                {children(
                  row,
                  (field) =>
                    bind(`${name}.${i}.${field}`, String(row[field]), (text) =>
                      change({ [field]: text } as Partial<Row>),
                    ),
                  change,
                )}
                {canRemove(row) && (
                  <button
                    type="button"
                    className="text-link min-w-6 justify-self-start"
                    onClick={() => {
                      onChange(rows.filter((other) => other !== row));
                      adding.current?.focus();
                    }}
                  >
                    {t('common.do.remove')}
                  </button>
                )}
              </div>
            </Fold>
          );
        })}
      </div>
      {rows.length < max && (
        <button
          ref={adding}
          type="button"
          className="text-link mt-3"
          onClick={() => {
            const row = newRow();
            setAdded(row.id);
            onChange([...rows, row]);
          }}
        >
          {add}
        </button>
      )}
    </div>
  );
}
