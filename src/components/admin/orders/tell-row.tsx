import { useTranslations } from 'next-intl';
import { OptionRow } from '@/components/ui/option-row';

/** "Tell the customer". Only shown when there really is something to tell. */
export const TellRow = ({ isOn, onChange }: { isOn: boolean; onChange: (isOn: boolean) => void }) => (
  <OptionRow
    type="checkbox"
    label={useTranslations('admin.change')('tell')}
    checked={isOn}
    onChange={({ target }) => onChange(target.checked)}
  />
);
