'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { sizesOf } from '@/components/stage/piece';
import { Stage } from '@/components/stage/stage';
import { Travels } from '@/components/stage/travels';
import { askFor, useTurn } from '@/components/stage/use-turn';
import { Photo } from '@/components/ui/photo';
import type { Ground } from '@/generated/prisma/enums';
import { whenIdle } from '@/lib/idle';
import type { PhotoInfo } from '@/lib/photo';
import { typedEarly } from '@/lib/typed-early';

type ItemPhoto = PhotoInfo & { alt: string };
type Props = { slug: string; name: string; ground: Ground; hasPlaque: boolean; photos: ItemPhoto[] };

/** The stage of one chocolate. Its photos change like the boxes of the landing page: one sinks, the next one rises. */
export function Photos({ slug, name, ground, hasPlaque, photos }: Props) {
  const t = useTranslations();
  const { stage, turn, choose } = useTurn(photos[0]?.key ?? '');
  // A photo can be replaced while the page is open. The first one takes its place
  const known = (key: string) => (photos.some((photo) => photo.key === key) ? key : photos[0]?.key);
  const goal = known(turn.goal);
  const shown = known(turn.shown);

  const beside = (step: 1 | -1) => photos[photos.findIndex(({ key }) => key === goal) + step]?.key;
  const next = beside(1);
  useEffect(() => {
    if (next) whenIdle(() => askFor(stage.current, next));
  }, [next, stage]);

  const swipe = (step: 1 | -1) => {
    const key = beside(step);
    if (!key) return;
    choose(key);
    // Do the small pictures not fit, the chosen one could be out of sight
    const small = stage.current?.querySelector(`.shots [value="${key}"]`)?.parentElement;
    small?.scrollIntoView({ block: 'nearest', inline: 'center' });
  };

  const onStage = (photo: ItemPhoto) => (
    <div
      key={photo.key}
      data-turn={photo.key}
      hidden={photo.key !== shown}
      className={`${photo.isCutout ? '' : 'piece-fill'} ${turn.move ?? ''}`}
    >
      <Photo photo={photo} alt={photo.alt} sizes={sizesOf(photo)} first={photo === photos[0]} />
    </div>
  );

  return (
    <Stage ref={stage} ground={ground} hasPlaque={hasPlaque} onSwipe={swipe}>
      <Travels slug={slug}>
        <div data-piece className="piece">
          {photos.filter(({ isCutout }) => isCutout).map(onStage)}
        </div>
      </Travels>
      {photos.filter(({ isCutout }) => !isCutout).map(onStage)}

      {photos.length === 0 && <p className="piece grid place-items-center">{t('common.note.noPhoto')}</p>}
      {photos.length > 1 && (
        <fieldset aria-label={name} className="shots">
          {photos.map((photo, i) => (
            <label key={photo.key}>
              <input
                ref={typedEarly}
                type="radio"
                name="photo"
                value={photo.key}
                aria-label={t('item.photo', { number: i + 1, total: photos.length })}
                checked={photo.key === goal}
                onChange={() => choose(photo.key)}
                autoComplete="off" // after Back the browser would mark the last one, and the first stands on the stage
                className="sr-only"
              />
              <Photo photo={photo} alt="" sizes="72px" />
            </label>
          ))}
        </fieldset>
      )}
    </Stage>
  );
}
