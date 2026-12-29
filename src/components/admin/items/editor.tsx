'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import { Field } from '@/components/ui/field';
import { TextLink } from '@/components/ui/link-button';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { hasConnection } from '@/lib/connection';
import { nameIn } from '@/lib/item';
import { newKey } from '@/lib/key';
import { PHOTOS_MAX, TEXT } from '@/lib/limits';
import { answerOf, type Failure } from '@/lib/result';
import { forget, recall, remember } from '@/lib/session';
import { slugify } from '@/lib/slug';
import { saveItem } from '@/server/actions/admin/items';
import type { ItemToEdit } from '@/server/queries/items';
import { SaveBar } from '../save-bar';
import { atRest, type Change, changed, type Fields, fieldsOf, type PhotoField, read } from './fields';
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

  // A save without an answer yet. Nobody knows whether it is in the shop, so exactly the same is sent again, with the same
  // key and for the same version, and until then nothing can be changed
  const [sent, setSent] = useState<{ key: string; version: number }>();
  const isFixed = sent !== undefined;

  // The stock that was shown when somebody began to change it. The number typed is compared with that one, so what is
  // sold meanwhile is taken off, not brought back: the page may show a newer number long before it is saved
  const inShop = item?.stock ?? 0;
  const [shown, setShown] = useState(inShop);
  const isTold = refusal?.code === 'CHANGED_MEANWHILE'; // "The shop has 12 now." From here on it replaces that one
  if (isTold && shown !== inShop) setShown(inShop);

  const saved = fieldsOf(item);
  if (edits.stock !== undefined) saved.stock = String(shown);
  if (!item && edits.nameEn) saved.slug = slugify(edits.nameEn); // follows the name until somebody writes it
  const fields = { ...saved, ...edits };
  const count = Object.keys(changed(edits, saved)).length;
  const { input, wrong, missing } = read(fields);
  const marked = wasChecked ? wrong : {};
  const isBusy = isSaving || fields.photos.some(({ upload }) => upload && !upload.lost);

  // On a phone "Back" is the usual way out, and no page can ask before it. So what is not saved waits in this tab, until
  // it is saved, discarded or left on purpose. Is there a newer version, only what was sent stays: the shop decides
  const place = `unsaved ${item?.id ?? 'new'}`;
  const version = item ? item.updatedAt.getTime() : 0;
  const waiting = JSON.stringify(changed(atRest(edits), saved));
  const isOpen = useRef(false);
  useEffect(() => {
    if (isOpen.current) return; // only when the page opens: later it would take away what is on its way
    isOpen.current = true;
    const kept = JSON.parse(recall(place) ?? '{}');
    if (kept.version !== version && !kept.sent) return;
    setEdits(JSON.parse(kept.waiting));
    setShown(kept.shown);
    setSent(kept.sent);
    if (kept.sent) setRefusal({ code: 'UNKNOWN' });
    else toast(t('admin.save.back'));
  }, [place, version, t]);
  useEffect(() => {
    if (waiting === '{}') forget(place);
    else remember(place, JSON.stringify({ version, shown, sent, waiting }));
  }, [place, version, shown, sent, waiting]);

  const reset = () => {
    setEdits({});
    setSent(undefined);
    setRefusal(undefined);
    setGone(undefined);
    setWasChecked(false);
  };
  // Nothing differs from the shop any more, so what one was told or was waiting for is over
  if (count === 0 && !isSaving && (refusal || isFixed)) reset();

  // A change that is taken back is forgotten. Otherwise it would count again as soon as somebody else has saved
  const edit = (before: Partial<Fields>, news: Partial<Fields>) => {
    const others = Object.fromEntries(Object.entries(before).filter(([field]) => !(field in news)));
    return { ...others, ...changed(news, saved) };
  };
  const change: Change = (news) => {
    if (news.stock !== undefined && edits.stock === undefined) setShown(inShop);
    setEdits((before) => edit(before, news));
  };
  const discard = () => {
    if (isSaving) return; // too late
    const empty = () => {
      reset();
      setRound(round + 1);
    };
    if (isFixed) {
      // First what the shop has. And no way back: under a new key it could count twice
      start(async () => {
        if (!(await hasConnection())) return;
        start(() => {
          router.refresh();
          empty();
        });
      });
      return;
    }
    empty();
    if (waiting === '{}') return; // only files were on their way
    return () => setEdits((now) => ({ ...JSON.parse(waiting), ...now }));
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
    if (first && !sent) return (first as HTMLElement).focus();

    const here = location.pathname;
    const now = sent ?? { key: newKey(), version };
    setSent(now);
    start(async () => {
      const opened = item && { id: item.id, updatedAt: new Date(now.version) };
      const answer = await answerOf(saveItem({ ...input, key: now.key, saved: opened, seen: Number(saved.stock) }));
      if (!answer.ok) {
        // After "Back" nobody reads the answer. So it counts as lost, and what was sent waits there
        const isAway = location.pathname !== here;
        if (isAway) toast(t('admin.save.open', { name: title }));
        const error: Failure = isAway ? { code: 'UNKNOWN' } : answer.error;
        return start(() => {
          setRefusal(error);
          // "Signed out" says nothing about the try before it. Every other answer says that nothing was saved
          if (error.code !== 'UNKNOWN') setSent(error.code === 'NOT_ALLOWED' ? sent : undefined);
        });
      }
      const { id, sold, stock } = answer.data;
      forget(place); // the page of a new one is gone before it could do that itself
      const isOther = edits.stock !== undefined && stock !== input.wanted;
      if (sold > 0) toast(t('admin.stock.corrected', { sold, now: stock }));
      else toast(isOther ? t('admin.stock.changed', { now: stock }) : t('admin.save.saved'));
      start(() => {
        reset();
        // After "Back" one is somewhere else already
        if (!item && location.pathname.endsWith('/items/new')) router.replace(`/admin/items/${id}`);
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
        error={marked[name] && t('admin.edit.needed')}
      />
    );
  };
  const title = nameIn(locale, item, t('admin.edit.new'));
  const hasUpload = fields.photos.some(({ upload }) => upload);
  const backSays = [waiting !== '{}' && t('admin.save.kept', { name: title }), hasUpload && t('admin.save.photoLost')];
  // Whoever is about to save anyway should know what the number replaces
  const stockNow = isTold && edits.stock ? inShop : undefined;

  return (
    <form onSubmit={save} noValidate>
      <div className="sheet" inert={isFixed}>
        <div className="sheet-head">
          <h1>{title}</h1>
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
          placeNow={saved.stagePosition}
          coverIsCutout={fields.photos[0]?.info?.isCutout ?? false}
          hasNewAddress={item !== null && item.publishedAt !== null && fields.slug !== item.slug}
        />
        {item && <Remove item={item} name={title} onRemoved={reset} />}
      </div>
      <SaveBar
        count={count}
        onDiscard={discard}
        onLeave={() => forget(place)}
        backSays={isFixed ? undefined : backSays.filter(Boolean).join(' ')}
        isBusy={isBusy}
        refusal={refusal}
      >
        {gone && !isFixed && fields.photos.length < PHOTOS_MAX && (
          <span role="status">
            {t('admin.edit.photoGone')} <TextLink onClick={undo}>{t('common.do.undo')}</TextLink>
          </span>
        )}
      </SaveBar>
    </form>
  );
}
