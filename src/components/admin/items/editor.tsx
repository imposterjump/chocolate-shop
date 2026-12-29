'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState, useTransition } from 'react';
import { Field } from '@/components/ui/field';
import { TextLink } from '@/components/ui/link-button';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { PHOTOS_MAX, TEXT } from '@/lib/limits';
import { answerOf, type Failure } from '@/lib/result';
import { slugify } from '@/lib/slug';
import { saveItem } from '@/server/actions/admin/items';
import type { ItemToEdit } from '@/server/queries/items';
import { SaveBar } from '../save-bar';
import { type Change, changed, type Fields, fieldsOf, type PhotoField, read } from './fields';
import { GroundChoice } from './ground-choice';
import { Photos } from './photos';
import { Remove } from './remove';
import { Selling } from './selling';
import { ShopBlock } from './shop-block';

type Props = {
  /** Null: a new one */
  item: ItemToEdit | null;
  places: Record<number, string>;
};

/**
 * One chocolate, one form, one "Save". Only what somebody has changed is kept here, everything else is what the server
 * said last. So if two people work on the same chocolate, "Save anyway" replaces only the fields that one has touched.
 */
export function Editor({ item, places }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const [wasChecked, setWasChecked] = useState(false); // nobody is told off before pressing "Save"
  const [refusal, setRefusal] = useState<Failure>();
  const [gone, setGone] = useState<{ photo: PhotoField; at: number }>();
  const [round, setRound] = useState(0); // "Discard" also ends the uploads
  const [isSaving, start] = useTransition();

  const saved = fieldsOf(item);
  if (!item && edits.nameEn) saved.slug = slugify(edits.nameEn); // follows the name until somebody writes it
  const fields = { ...saved, ...edits };
  const count = Object.keys(changed(edits, saved)).length;
  const { input, wrong, missing } = read(fields);
  const marked = wasChecked ? wrong : {};
  const isBusy = isSaving || fields.photos.some(({ upload }) => upload && !upload.lost);

  // A change that is taken back is forgotten. Otherwise it would count again as soon as somebody else has saved. While
  // it is being saved nothing is forgotten, because then the old value is the change
  const edit = (before: Partial<Fields>, news: Partial<Fields>) => {
    const others = Object.fromEntries(Object.entries(before).filter(([field]) => !(field in news)));
    return { ...others, ...(isSaving ? news : changed(news, saved)) };
  };
  const change: Change = (news) => setEdits((before) => edit(before, news));
  const keep = (some: (now: Partial<Fields>) => Partial<Fields>) => {
    setEdits(some);
    setRefusal(undefined);
    setGone(undefined);
    setWasChecked(false);
  };
  const discard = () => {
    if (isSaving) return; // too late
    keep(() => ({}));
    setRound(round + 1);
  };

  const changePhotos = (news: (photos: PhotoField[]) => PhotoField[]) =>
    setEdits((before) => edit(before, { photos: news(before.photos ?? saved.photos) }));
  const remove = (photo: PhotoField) => {
    const at = fields.photos.indexOf(photo);
    changePhotos((all) => all.filter(({ key }) => key !== photo.key));
    setGone(photo.id ? { photo: { ...photo, upload: undefined }, at } : undefined);
  };
  const undo = () => {
    if (gone) changePhotos((all) => all.toSpliced(gone.at, 0, gone.photo));
    setGone(undefined);
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy || count === 0) return;
    setWasChecked(true);
    const first = [...event.currentTarget.elements].find((field) => (field as HTMLInputElement).name in wrong);
    if (first) return (first as HTMLElement).focus();

    start(async () => {
      const version = item && { id: item.id, updatedAt: item.updatedAt };
      const answer = await answerOf(saveItem({ ...input, saved: version, seen: item?.stock ?? 0 }));
      if (!answer.ok) return start(() => setRefusal(answer.error));
      const { id, sold, stock } = answer.data;
      toast(sold > 0 ? t('admin.stock.corrected', { sold, now: stock }) : t('admin.save.saved'));
      start(() => {
        keep((now) => changed(now, fields)); // what was typed meanwhile is not saved yet
        if (!item) router.replace(`/admin/items/${id}`);
      });
    });
  };

  const text = (name: 'nameEn' | 'nameAr' | 'descriptionEn' | 'descriptionAr', label: string) => {
    const [lang, dir] = name.endsWith('En') ? ['en', 'ltr'] : ['ar', 'rtl'];
    const isName = name.startsWith('name');
    return (
      <Field
        name={name}
        label={label}
        lang={lang}
        dir={dir}
        lines={isName ? undefined : 2}
        maxLength={isName ? TEXT.itemName : TEXT.sentence}
        autoComplete="off"
        value={fields[name]}
        onChange={({ target }) => change({ [name]: target.value })}
      />
    );
  };
  // Whoever is about to save anyway should know what the number replaces
  const stockNow = refusal?.code === 'CHANGED_MEANWHILE' && edits.stock ? item?.stock : undefined;

  return (
    <form onSubmit={save} noValidate>
      {/* A new chocolate gets a page of its own: what one types until that is there would be lost */}
      <div className="sheet" inert={!item && isSaving}>
        <div className="sheet-head">
          <h1>{(locale === 'ar' ? item?.nameAr : item?.nameEn) || t('admin.edit.new')}</h1>
        </div>
        <Photos key={round} photos={fields.photos} onChange={changePhotos} onRemove={remove} />
        <GroundChoice value={fields.ground} onChange={(ground) => change({ ground })} />
        <section>
          <h2>{t('admin.edit.texts')}</h2>
          <div className="fields md:grid-cols-2">
            {text('nameEn', t('admin.edit.nameEn'))}
            {text('nameAr', t('admin.edit.nameAr'))}
            {text('descriptionEn', t('admin.edit.textEn'))}
            {text('descriptionAr', t('admin.edit.textAr'))}
          </div>
        </section>
        <Selling fields={fields} wrong={marked} onChange={change} stockNow={stockNow} />
        <ShopBlock
          fields={fields}
          wrong={marked}
          onChange={change}
          missing={missing}
          places={places}
          coverIsCutout={fields.photos[0]?.info?.isCutout ?? false}
          hasNewAddress={item !== null && item.publishedAt !== null && fields.slug !== item.slug}
        />
        {item && <Remove item={item} />}
      </div>
      <SaveBar count={count} onDiscard={discard} isBusy={isBusy} refusal={refusal}>
        {gone && fields.photos.length < PHOTOS_MAX && (
          <span role="status">
            {t('admin.edit.photoGone')} <TextLink onClick={undo}>{t('common.do.undo')}</TextLink>
          </span>
        )}
      </SaveBar>
    </form>
  );
}
