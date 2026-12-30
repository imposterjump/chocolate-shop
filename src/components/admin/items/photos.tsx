import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Field } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { TextLink } from '@/components/ui/link-button';
import { Photo } from '@/components/ui/photo';
import { newKey } from '@/lib/key';
import { PHOTOS_MAX, TEXT } from '@/lib/limits';
import { apart } from '@/lib/words';
import { Refused } from '../refused';
import { giveUp, infoOf, type PhotoField } from './fields';
import { FilePick } from './file-pick';
import { useDrag } from './use-drag';
import { useUploads } from './use-uploads';

type Props = {
  photos: PhotoField[];
  /** Always says how the newest list changes: while somebody moves one photo, another one may arrive */
  onChange: (news: (photos: PhotoField[]) => PhotoField[]) => void;
  onRemove: (photo: PhotoField) => void;
};

/** The photos in their order, the first is the cover. Each is changed on its own, and nothing is final before "Save". */
export function Photos({ photos, onChange, onRemove }: Props) {
  const t = useTranslations('admin.edit');
  const words = useTranslations('common.do');
  const locale = useLocale();
  const uploads = useUploads();
  const [selected, setSelected] = useState('');
  const [refused, setRefused] = useState<string[]>([]);
  const at = photos.findIndex(({ key }) => key === selected);
  const photo = photos[at];
  const lost = photos.filter(({ upload }) => upload?.lost);

  const change = (key: string, news: (photo: PhotoField) => PhotoField[]) =>
    onChange((all) => all.flatMap((one) => (one.key === key ? news(one) : [one])));
  const move = (key: string, to: number) =>
    onChange((all) => {
      const [held] = all.filter((one) => one.key === key);
      return held ? all.filter((one) => one !== held).toSpliced(to, 0, held) : all;
    });
  const drag = useDrag((from, to) => move(photos[from]?.key ?? '', to));

  const send = (key: string, file: File) => {
    const is = (upload: PhotoField['upload']) => change(key, (one) => [{ ...one, upload }]);
    is({ file, percent: 0 });
    uploads.start(key, file, {
      onProgress: (percent) => is({ file, percent }),
      onAnswer: (answer) => {
        if (answer.ok) {
          const { data } = answer;
          return change(key, (one) => [{ ...one, id: data.id, info: infoOf(data), upload: undefined }]);
        }
        const { code, field } = answer.error;
        if (code !== 'VALIDATION') return is({ file, percent: 0, lost: code });
        change(key, giveUp); // this file will never do
        // Kept apart by two invisible signs: a name of digits would be turned round in an Arabic sentence
        const why = t(field === 'size' ? 'photoBig' : 'photoBad', { file: apart(file.name) });
        setRefused((before) => [...before.filter((one) => one !== why), why]);
      },
    });
  };
  const add = (files: File[]) => {
    const some = files.slice(0, PHOTOS_MAX - photos.length);
    setRefused(some.length < files.length ? [t('photosMax', { max: PHOTOS_MAX })] : []);
    for (const file of some) {
      const key = newKey(); // also for the same file twice
      onChange((all) => [...all, { key, id: '', altEn: '', altAr: '' }]);
      send(key, file);
    }
  };
  const replace = ([file]: File[]) => {
    setRefused([]);
    if (file) send(selected, file);
  };

  // The button that was pressed may be gone or off: the first photo cannot move ahead, one on its way is not replaced
  const album = useRef<HTMLUListElement>(null);
  const buttons = `${at} ${photo?.upload !== undefined} ${lost.length}`;
  const was = useRef(buttons);
  useEffect(() => {
    if (was.current === buttons) return;
    was.current = buttons;
    if (!document.activeElement?.matches('body, :disabled')) return;
    const tile = album.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    (tile ?? album.current)?.focus({ preventScroll: true });
  }, [buttons]);

  // On a phone they would stand behind the bar or below the screen
  const tools = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) tools.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const caption = ({ info, upload }: PhotoField, i: number) => {
    if (upload?.lost) return t('notSent');
    if (upload) return t('uploading', { percent: upload.percent });
    if (i === 0) return t(info?.isCutout ? 'coverCut' : 'coverOwn');
    return t(info?.isCutout ? 'cut' : 'own');
  };
  const about = (name: 'altEn' | 'altAr', lang: string, dir: string) => (
    <Field
      label={t(name)}
      lang={lang}
      dir={dir}
      maxLength={TEXT.alt}
      autoComplete="off"
      enterKeyHint="next"
      value={photo?.[name]}
      onChange={({ target }) => change(selected, (one) => [{ ...one, [name]: target.value }])}
    />
  );

  return (
    <section
      aria-labelledby="photos"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        add([...event.dataTransfer.files]);
      }}
    >
      <h2 id="photos">{t('photos')}</h2>
      <p className="text-muted">{t('photosHint')}</p>
      <ul
        ref={album}
        tabIndex={-1}
        aria-labelledby="photos"
        className="album"
        onDragStart={(event) => event.preventDefault()} // the browser would take the picture along, not the photo
      >
        {photos.map((one, i) => (
          <li
            key={one.key}
            ref={drag.stay}
            style={drag.shift(i)}
            data-held={drag.held === i || undefined}
            onPointerDown={(event) => drag.start(event, i, photos.length)}
          >
            <button
              type="button"
              aria-pressed={one.key === selected}
              onClick={() => setSelected(one.key === selected ? '' : one.key)}
            >
              <span className="thumb" data-waits={one.upload && true}>
                {one.info && <Photo photo={one.info} alt={locale === 'ar' ? one.altAr : one.altEn} sizes="148px" />}
                {one.upload?.lost && <Icon name="warn" className="size-6" />}
              </span>
              <small>{caption(one, i)}</small>
            </button>
          </li>
        ))}
        {photos.length < PHOTOS_MAX && (
          <li>
            <FilePick label={t('addPhotos')} className="add" multiple onPick={add} />
          </li>
        )}
      </ul>

      <div role="alert" className="text-danger font-medium">
        {refused.map((why) => (
          <p key={why} className="pt-3">
            {why}
          </p>
        ))}
      </div>
      {lost[0]?.upload?.lost && (
        <p className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3">
          {lost[0].upload.lost === 'NOT_ALLOWED' ? (
            <Refused code="NOT_ALLOWED" />
          ) : (
            <span role="alert">{t('photosLost', { count: lost.length })}</span>
          )}
          <button
            type="button"
            name="photos"
            className="text-link"
            onClick={() => {
              for (const { key, upload } of lost) if (upload) send(key, upload.file);
            }}
          >
            {words('tryAgain')}
          </button>
          <TextLink onClick={() => onChange((all) => all.flatMap((one) => (one.upload?.lost ? giveUp(one) : [one])))}>
            {words('remove')}
          </TextLink>
        </p>
      )}

      {photo && (
        <>
          <div ref={tools} className="flex flex-wrap items-center gap-x-7 gap-y-3 pt-5">
            <FilePick label={t('replace')} className="btn" isOff={photo.upload !== undefined} onPick={replace} />
            {at > 0 && <TextLink onClick={() => move(selected, 0)}>{t('makeCover')}</TextLink>}
            {at > 0 && <TextLink onClick={() => move(selected, at - 1)}>{t('earlier')}</TextLink>}
            {at < photos.length - 1 && <TextLink onClick={() => move(selected, at + 1)}>{t('later')}</TextLink>}
            <span className="text-danger">
              <TextLink
                onClick={() => {
                  uploads.stop(selected);
                  onRemove(photo);
                }}
              >
                {words('remove')}
              </TextLink>
            </span>
          </div>
          <div className="fields md:grid-cols-2">
            {about('altEn', 'en', 'ltr')}
            {about('altAr', 'ar', 'rtl')}
          </div>
        </>
      )}
    </section>
  );
}
