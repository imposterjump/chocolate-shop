'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type ComponentProps, type FormEvent, type ReactNode, useState, useTransition } from 'react';
import { Icon } from '@/components/ui/icon';
import { Select } from '@/components/ui/select';
import { useRouter } from '@/i18n/navigation';
import { typedEarly } from '@/lib/typed-early';

/** What somebody types or chooses, until the address says something else: after "Back" or "Show all". */
function useShown(asked: string) {
  const [shown, setShown] = useState(asked);
  const [known, setKnown] = useState(asked);
  if (known !== asked) {
    setKnown(asked);
    setShown(asked);
  }
  return [shown, setShown] as const;
}

type Props = {
  path: string;
  q: string;
  /** What it can look for */
  hint: string;
  /** What else stands in the address, as long as the words stay the same: new ones look among all */
  within?: Record<string, string | undefined>;
  children?: ReactNode;
};

/** The search of a list, and what else narrows it down. All of it stands in the address, so that "Back" and a reload keep it. */
export function Find({ path, q, hint, within = {}, children }: Props) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const router = useRouter();
  const [isLooking, start] = useTransition();
  const [text, setText] = useShown(q);
  const look = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const asked = [...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value).trim()]);
    const query = new URLSearchParams(asked.filter(([, value]) => value)).toString(); // its .size is too young for iOS 16
    start(() => router.push(query ? `${path}?${query}` : path, { scroll: false }));
    // The keyboard of a phone would cover what was found
    const field = document.activeElement;
    if (field instanceof HTMLInputElement && matchMedia('(hover: none)').matches) field.blur();
  };
  return (
    <search>
      <form
        action={`/${locale}${path}`}
        autoComplete="off" // the address says what stands here, not what the browser remembers
        onSubmit={look}
        // What is chosen counts at once. A moment later: what was typed or chosen before the page has started tells itself
        // field by field, and all of it counts
        onChange={({ target, currentTarget }) =>
          target instanceof HTMLSelectElement && setTimeout(() => currentTarget.requestSubmit())
        }
        className="find"
      >
        <label className="grid gap-1.5 text-[.9375rem]">
          <span className="font-medium @max-[43.75rem]/page:sr-only">{t('search')}</span>
          <span className="relative">
            <Icon name="lens" className="absolute inset-y-0 start-3.5 my-auto size-[18px]" />
            <input
              ref={typedEarly}
              type="search"
              name="q"
              value={text}
              onChange={({ target }) => setText(target.value)}
              maxLength={100}
              placeholder={hint}
              enterKeyHint="search"
              className="input ps-11 text-ellipsis"
            />
          </span>
        </label>
        {children}
        {text.trim() === q &&
          Object.entries(within).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value ?? ''} />
          ))}
        {isLooking && <i className="progress" />}
      </form>
    </search>
  );
}

type ChoiceProps = Pick<ComponentProps<typeof Select>, 'label' | 'options'> & { name: string; value?: string };

/** One of a few that narrow the list down. */
export function Choice({ value = '', ...rest }: ChoiceProps) {
  const [shown, setShown] = useShown(value);
  return <Select {...rest} value={shown} onChange={setShown} />;
}
