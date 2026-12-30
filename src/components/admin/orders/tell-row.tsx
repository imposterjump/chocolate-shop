import { useTranslations } from 'next-intl';
import { OptionRow } from '@/components/ui/option-row';

/**
 * "Tell the customer". Only shown when there really is something to tell. The line below it closes it: the note that
 * follows is for the team, and never first, because the first field gets the focus and the phone its keyboard.
 */
export const TellRow = ({ isOn, onChange }: { isOn: boolean; onChange: (isOn: boolean) => void }) => (
  <div className="border-hair border-b">
    <OptionRow
      type="checkbox"
      label={useTranslations('admin.change')('tell')}
      checked={isOn}
      onChange={({ target }) => onChange(target.checked)}
    />
  </div>
);
