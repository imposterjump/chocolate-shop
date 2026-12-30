'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { Step } from '@/components/ui/quantity';
import { Thumb } from '@/components/ui/thumb';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { hasConnection } from '@/lib/connection';
import { readCount } from '@/lib/item';
import { newKey } from '@/lib/key';
import { goOn, leadTo } from '@/lib/keyboard';
import { STOCK_MAX } from '@/lib/limits';
import type { PhotoInfo } from '@/lib/photo';
import { answerOf, type Failure } from '@/lib/result';
import { forget, recall, remember } from '@/lib/session';
import { typedEarly } from '@/lib/typed-early';
import { listWords } from '@/lib/words';
import { saveStock } from '@/server/actions/admin/stock';
import { SaveBar } from '../save-bar';
import { useEnding } from '../use-ending';

export type StockNote = 'low' | 'soldOut' | 'items.hidden';
type Row = { id: string; name: string; photo?: PhotoInfo; stock: number; note?: StockNote };
/** The number that was shown when somebody began to change it, and what stands in the field now */
type Edit = { seen: number; typed: string };
type News = { id: string; stock: number; sold: number };
/** A save that has no answer yet: nobody knows whether it is in the shop */
type Sent = { key: string; at: number; edits: Record<string, Edit> };
const PLACE = 'sent stock';
const DAY = 24 * 60 * 60_000; // the shop knows a key for much longer, see once.ts

/** The stock of all chocolates in one form (FR-AST-01). */
export function StockForm({ rows, children }: { rows: Row[]; children: ReactNode }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [news, setNews] = useState<News[]>([]); // numbers that are not the ones that were typed
  const [wasChecked, setWasChecked] = useState(false); // nobody is told off before pressing "Save"
  const [refusal, setRefusal] = useState<Failure>();
  const [sent, setSent] = useState<Sent>();
  const [isSaving, setIsSaving] = useState(false); // no transition: it would hold back "no answer" while the network is silent
  // Until the answer is there, exactly the same is sent again with the same key, so nobody can change it
  const isFixed = sent !== undefined;

  // What was sent waits in this tab, because "Back" and a reload would forget it. Whoever then types the same number once
  // more would count it twice. First what waits is read, then what is over is forgotten
  useEffect(() => {
    const kept = JSON.parse(recall(PLACE) ?? '{}');
    if (!(kept.at > Date.now() - DAY)) return;
    setSent(kept);
    setEdits(kept.edits);
    setRefusal({ code: 'UNKNOWN' });
  }, []);
  useEffect(() => {
    if (sent) remember(PLACE, JSON.stringify(sent));
    else forget(PLACE);
  }, [sent]);
  // "Back" shows this page from memory, with the numbers from before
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
    setSent(undefined);
    setRefusal(undefined);
    setWasChecked(false);
  };
  const { isEnding, tell, askAgain } = useEnding<News[]>(PLACE, rows, (news) => {
    reset();
    setNews(news);
  });
  const isBusy = isSaving || isEnding;
  // Every chocolate that was sent was removed meanwhile. That a number is right by now says nothing: one box sold in
  // between is enough for that, only the key knows whether the save has arrived
  if (sent && !isBusy && changed.length === 0) reset();

  const discard = () => {
    if (isBusy) return; // too late
    if (!sent) {
      reset();
      return () => setEdits((now) => ({ ...edits, ...now }));
    }
    // The numbers under what was typed may be old, and typing over old ones could count twice. So first the new ones
    void askAgain(reset);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy || changed.length === 0) return;
    setWasChecked(true);
    const typed = changed.flatMap(({ wanted, ...row }) => (wanted === null ? [] : [{ ...row, wanted }]));
    const wrong = changed.find(({ wanted }) => wanted === null);
    if (wrong) return leadTo(event.currentTarget.elements.namedItem(wrong.id) as HTMLElement);

    const here = location.pathname;
    const now = sent ?? { key: newKey(), at: Date.now(), edits };
    setSent(now);
    setIsSaving(true);
    const answer = await answerOf(saveStock({ key: now.key, rows: typed }));
    setIsSaving(false);
    if (!answer.ok) {
      // After "Back" nobody reads the answer. So it counts as lost, and what was sent waits there
      const isAway = location.pathname !== here;
      if (isAway) toast(t('save.open', { name: t('nav.stock') }));
      const error: Failure = isAway ? { code: 'UNKNOWN' } : answer.error;
      setRefusal(error);
      // "Signed out" says nothing about the try before it. Every other answer says that nothing was saved
      if (error.code !== 'UNKNOWN') setSent(error.code === 'NOT_ALLOWED' ? sent : undefined);
      return;
    }
    const { data } = answer;
    const other = data.filter(({ id, stock }) => typed.some((row) => row.id === id && row.wanted !== stock));
    const isGone = ({ id }: Row) => typed.some((row) => row.id === id) && !data.some((row) => row.id === id);
    const gone = rows.filter(isGone).map(({ name }) => name);
    if (gone.length > 0) toast(t('stock.removed', { names: listWords(gone, locale) }));
    else toast(other.length > 0 ? t('stock.look') : t('save.saved'));
    tell(other);
  };

  return (
    <form onSubmit={save} onKeyDown={goOn} noValidate>
      <div className="sheet">
        <div className="sheet-head">
          <h1>{t('nav.stock')}</h1>
          {children}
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
                  {/* Always there and in the place of the note, so that no row moves under the thumb */}
                  <small className={count !== seen || note === 'items.hidden' ? 'text-muted' : 'text-warn'}>
                    {count !== seen ? t('stock.was', { count: seen }) : note && t(note)}
                  </small>
                </div>
                <fieldset aria-labelledby={`${id}-name`}>
                  {step(-1)}
                  <input
                    ref={typedEarly}
                    name={id}
                    className="input"
                    aria-labelledby={`${id}-name`}
                    aria-invalid={isWrong || undefined}
                    aria-describedby={isWrong || other ? `${id}-says` : undefined}
                    inputMode="numeric"
                    autoComplete="off"
                    enterKeyHint="next"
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
        backSays={isFixed ? undefined : t('stock.lost')}
        isBusy={isBusy}
        refusal={refusal}
      />
    </form>
  );
}
