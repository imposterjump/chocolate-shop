import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { plaqueText } from '@/lib/plaque';
import { typedEarly } from '@/lib/typed-early';

type Props = { value: string; onChange: (value: string) => void };

/** The name in chocolate. While somebody types it already stands on the plaque beside the field (BR-12). */
export function Plaque({ value, onChange }: Props) {
  const t = useTranslations('item.plaque');
  const id = useId();
  const name = plaqueText(value).trim();

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1 pb-4.5">
      <div className="grid flex-1 basis-36 gap-1.5 text-[.9375rem]">
        <label htmlFor={id} className="font-medium">
          {t('label')}
        </label>
        <input
          ref={typedEarly}
          id={id}
          className="input"
          aria-describedby={`${id}-hint`}
          placeholder={t('forExample')}
          autoComplete="off"
          enterKeyHint="done"
          value={value}
          // Some keyboards put a word together first. Whoever changes it before it is finished gets it twice
          onChange={({ target, nativeEvent }) =>
            onChange((nativeEvent as InputEvent).isComposing ? target.value : plaqueText(target.value))
          }
          onBlur={() => onChange(name)}
          // "Done" on the keyboard of a phone closes it and does not put anything into the cart
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.currentTarget.blur();
          }}
        />
        <p id={`${id}-hint`} className="text-muted">
          {t('hint')}
        </p>
      </div>
      <p aria-hidden="true" className="plaque">
        <span dir="auto" className={name ? undefined : 'opacity-50'}>
          {name || t('example')}
        </span>
      </p>
    </div>
  );
}
