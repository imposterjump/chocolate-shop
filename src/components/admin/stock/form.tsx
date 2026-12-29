'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useState, useTransition } from 'react';
import { Step } from '@/components/ui/quantity';
import { Thumb } from '@/components/ui/thumb';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { hasConnection } from '@/lib/connection';
import { readCount } from '@/lib/item';
import { newKey } from '@/lib/key';
import { STOCK_MAX } from '@/lib/limits';
import type { PhotoInfo } from '@/lib/photo';
import { answerOf, type Failure } from '@/lib/result';
import { listWords } from '@/lib/words';
import { saveStock } from '@/server/actions/admin/stock';
import { SaveBar } from '../save-bar';

export type StockNote = 'low' | 'soldOut' | 'items.hidden';
type Row = { id: string; name: string; photo?: PhotoInfo; stock: number; note?: StockNote };
/** The number that was shown when somebody began to change it, and what stands in the field now */
type Edit = { seen: number; typed: string };
type News = { id: string; stock: number; sold: number };

/** The stock of all chocolates in one form (FR-AST-01). */
export function StockForm({ rows }: { rows: Row[] }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [news, setNews] = useState<News[]>([]); // numbers that are not the ones that were typed
  const [wasChecked, setWasChecked] = useState(false); // nobody is told off before pressing "Save"
  const [refusal, setRefusal] = useState<Failure>();
  const [lostKey, setLostKey] = useState(''); // of a save without an answer: nobody knows whether it is in already
  const [isBusy, start] = useTransition();

  // "Back" shows this page from memory, maybe with the numbers from before a save whose answer was lost
  useEffect(() => {
    void hasConnection().then((isThere) => isThere && router.refresh());
  }, [router]);

  const changed = rows.flatMap(({ id }) => {
    const edit = edits[id];
    const wanted = edit && readCount(edit.typed);
    return wanted === undefined || wanted === edit?.seen ? [] : [{ id, seen: edit?.seen ?? 0, wanted }];
  });
  const reset = () => {
    setEdits({});
    setLostKey('');
    setRefusal(undefined);
    setWasChecked(false);
  };

  const discard = () => {
    if (isBusy) return; // too late
    if (!lostKey) {
      reset();
      return () => setEdits((now) => ({ ...edits, ...now }));
    }
    // The numbers under what was typed may be old, and typing over old ones could count twice. So first the new ones
    start(async () => {
      if (!(await hasConnection())) return;
      start(() => {
        router.refresh();
        reset();
      });
    });
  };
  // Until it is clear, exactly the same is sent again, so nobody can change it
  const isFixed = isBusy || lostKey !== '';

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy || changed.length === 0) return;
    setWasChecked(true);
    const sent = changed.flatMap(({ wanted, ...row }) => (wanted === null ? [] : [{ ...row, wanted }]));
    const wrong = changed.find(({ wanted }) => wanted === null);
    if (wrong) return (event.currentTarget.elements.namedItem(wrong.id) as HTMLElement).focus();

    start(async () => {
      const key = lostKey || newKey();
      const answer = await answerOf(saveStock({ key, rows: sent }));
      if (!answer.ok) {
        const { error } = answer;
        return start(() => {
          setRefusal(error);
          if (error.code === 'UNKNOWN') setLostKey(key);
        });
      }
      const { data } = answer;
      const other = data.filter(({ id, stock }) => sent.some((row) => row.id === id && row.wanted !== stock));
      const isGone = ({ id }: Row) => sent.some((row) => row.id === id) && !data.some((row) => row.id === id);
      const gone = rows.filter(isGone).map(({ name }) => name);
      if (gone.length > 0) toast(t('stock.removed', { names: listWords(gone, locale) }));
      else toast(other.length > 0 ? t('stock.look') : t('save.saved'));
      start(() => {
        reset();
        setNews(other);
      });
    });
  };

  return (
    <form onSubmit={save} noValidate>
      <div className="sheet">
        <div className="sheet-head">
          <h1>{t('nav.stock')}</h1>
        </div>
        <ul className="stock">
          {rows.map(({ id, name, photo, stock, note }) => {
            const { seen, typed } = edits[id] ?? { seen: stock, typed: String(stock) };
            const count = readCount(typed);
            const other = news.find((one) => one.id === id);
            const change = (typed: string) => setEdits((before) => ({ ...before, [id]: { seen, typed } }));
            const step = (by: 1 | -1) => (
              <Step
                by={by}
                isOff={isFixed || (count ?? seen) === (by > 0 ? STOCK_MAX : 0)}
                onClick={() => change(String((count ?? seen) + by))}
              />
            );
            const isWrong = wasChecked && count === null;
            return (
              <li key={id}>
                <Thumb photo={photo} />
                <div>
                  <b id={`${id}-name`}>{name}</b>
                  {/* In the place of the note, so that no row moves under the thumb */}
                  {count !== seen ? (
                    <small className="text-muted">{t('stock.was', { count: seen })}</small>
                  ) : (
                    note && <small className={note === 'items.hidden' ? 'text-muted' : 'text-warn'}>{t(note)}</small>
                  )}
                </div>
                <fieldset aria-labelledby={`${id}-name`}>
                  {step(-1)}
                  <input
                    name={id}
                    className="input"
                    aria-labelledby={`${id}-name`}
                    aria-invalid={isWrong || undefined}
                    aria-describedby={isWrong || other ? `${id}-says` : undefined}
                    inputMode="numeric"
                    autoComplete="off"
                    readOnly={isFixed}
                    value={typed}
                    onChange={({ target }) => change(target.value)}
                  />
                  {step(1)}
                </fieldset>
                {isWrong ? (
                  <p id={`${id}-says`} className="text-danger">
                    {t('edit.countBad')}
                  </p>
                ) : (
                  other && (
                    <p id={`${id}-says`} className="text-muted">
                      {t(other.sold > 0 ? 'stock.corrected' : 'stock.changed', { sold: other.sold, now: other.stock })}
                    </p>
                  )
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <SaveBar
        count={changed.length}
        onDiscard={discard}
        backSays={isBusy || lostKey ? undefined : t('stock.lost')}
        isBusy={isBusy}
        refusal={refusal}
      />
    </form>
  );
}
