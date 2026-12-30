import { useTranslations } from 'next-intl';
import { type KeyboardEvent, type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { TextLink } from '@/components/ui/link-button';

type Props = {
  /** What was tried last, also when it was refused later */
  tried: string;
  /** Why that one does not work */
  error?: ReactNode;
  busy: boolean;
  /** It stands above the first question, and is answered there */
  isAbove: boolean;
  onApply: (code: string) => void;
};

/** "I have a discount code": one line, until somebody has one (FR-DSC-01). */
export function Code({ tried, error, busy, isAbove, onApply }: Props) {
  const t = useTranslations('checkout.code');
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState(tried);
  const isQuiet = isAbove || (!error && !busy);
  if (!isOpen && isQuiet) return <TextLink onClick={() => setIsOpen(true)}>{t('have')}</TextLink>;

  const apply = () => {
    if (typed.trim() && !busy) onApply(typed.trim());
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation(); // the form would go on to its next field
    apply();
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2.5">
      <Field
        label={t('label')}
        value={typed}
        onChange={({ target }) => setTyped(target.value)}
        onKeyDown={onKey}
        error={error}
        maxLength={40}
        dir="ltr"
        autoCapitalize="characters"
        autoComplete="off"
        autoFocus={isOpen}
        enterKeyHint="go"
      />
      <div className="mt-7">
        <Button kind="quiet" busy={busy} onClick={apply}>
          {t('apply')}
        </Button>
      </div>
    </div>
  );
}
