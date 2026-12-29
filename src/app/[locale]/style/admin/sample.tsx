'use client';

import { type FormEvent, useState } from 'react';
import { SaveBar } from '@/components/admin/save-bar';
import { Table } from '@/components/admin/table';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { TextLink } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { Link } from '@/i18n/navigation';

const EN = {
  title: 'Clients',
  remove: 'Remove photo',
  columns: ['Name', 'Contact', 'Orders', 'Spent', 'Last order'],
  names: ['Layla Haddad', 'Omar Al Farsi', 'Sheikha Noora bint Khalifa Al Mansoori and family', 'Sara Khan'],
  last: '28 December',
  restore: 'Restore',
  notes: 'Two notes',
  first: 'For the kitchen',
  second: 'For the driver',
  removed: 'Photo removed.',
  undo: 'Undo',
};
const AR: typeof EN = {
  title: 'العملاء',
  remove: 'إزالة الصورة',
  columns: ['الاسم', 'التواصل', 'الطلبات', 'المدفوع', 'آخر طلب'],
  names: ['ليلى حداد', 'عمر الفارسي', 'الشيخة نورة بنت خليفة المنصوري وعائلتها', 'سارة خان'],
  last: '28 ديسمبر',
  restore: 'استعادة',
  notes: 'ملاحظتان',
  first: 'للمطبخ',
  second: 'للسائق',
  removed: 'حُذفت الصورة.',
  undo: 'تراجع',
};
// As long as an address may well be
const LONG = 'maximilianaalexandrinavonhohenfels@averylongcompanyname.test';
const EMPTY = { first: '', second: '' };

/** A page as they will all be: a title, a table whose rows are links, fields, and one bar for everything unsaved. */
export function Sample({ arabic }: { arabic: boolean }) {
  const text = arabic ? AR : EN;
  const [notes, setNotes] = useState(EMPTY);
  const [isRemoved, setIsRemoved] = useState(false);
  const count = Object.values(notes).filter(Boolean).length + Number(isRemoved);

  const reset = () => {
    setNotes(EMPTY);
    setIsRemoved(false);
    return () => setNotes(notes);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    reset();
  };

  return (
    <form onSubmit={save}>
      <div className="sheet">
        <div className="sheet-head">
          <h1>{text.title}</h1>
          <Button kind="quiet" onClick={() => setIsRemoved(true)}>
            {text.remove}
          </Button>
        </div>
        <Table columns={text.columns}>
          {text.names.map((name, i) => (
            <tr key={name}>
              <td>
                <Link href={`/style/admin?client=${i}`}>{name}</Link>
              </td>
              <td>
                <bdi dir="ltr">{i === 1 ? LONG : `+971 50 123 456${i}`}</bdi>
              </td>
              <td data-label={text.columns[2]}>{3 + i}</td>
              <td data-label={text.columns[3]}>
                <Price fils={57400 + 126800 * i} />
              </td>
              {i === 1 ? (
                <td>
                  <TextLink onClick={() => setIsRemoved(true)}>{text.restore}</TextLink>
                </td>
              ) : (
                <td data-label={text.columns[4]}>{text.last}</td>
              )}
            </tr>
          ))}
        </Table>
        <section className="grid max-w-[640px] gap-3.5">
          <h2>{text.notes}</h2>
          {(['first', 'second'] as const).map((note) => (
            <Field
              key={note}
              label={text[note]}
              value={notes[note]}
              onChange={({ target }) => setNotes({ ...notes, [note]: target.value })}
            />
          ))}
        </section>
      </div>
      <SaveBar count={count} onDiscard={reset}>
        {isRemoved && (
          <span>
            {text.removed} <TextLink onClick={() => setIsRemoved(false)}>{text.undo}</TextLink>
          </span>
        )}
      </SaveBar>
    </form>
  );
}
