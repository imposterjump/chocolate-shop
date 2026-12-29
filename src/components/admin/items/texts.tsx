import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/field';
import { TEXT } from '@/lib/limits';
import type { Change, Fields, Wrong } from './fields';

type Props = { fields: Fields; wrong: Wrong; onChange: Change };

/** Name and one sentence, in both languages. */
export function Texts({ fields, wrong, onChange }: Props) {
  const t = useTranslations('admin.edit');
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
        enterKeyHint={isName ? 'next' : undefined}
        value={fields[name]}
        onChange={({ target }) => onChange({ [name]: target.value })}
        error={wrong[name] && t('needed')}
      />
    );
  };
  return (
    <section>
      <h2>{t('texts')}</h2>
      <div className="fields md:grid-cols-2">
        {text('nameEn', t('nameEn'))}
        {text('nameAr', t('nameAr'))}
        {text('descriptionEn', t('textEn'))}
        {text('descriptionAr', t('textAr'))}
      </div>
    </section>
  );
}
