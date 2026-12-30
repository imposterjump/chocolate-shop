'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, type HTMLInputTypeAttribute, type ReactNode, useState } from 'react';
import { Back } from '@/components/ui/back';
import { ChoiceCell } from '@/components/ui/choice-cell';
import { Field } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { useRouter } from '@/i18n/navigation';
import { cleanCode, fieldsOf, readCode, sayCode, sayDays } from '@/lib/code';
import { dubaiDay } from '@/lib/dates';
import { goOn } from '@/lib/keyboard';
import { saveCode } from '@/server/actions/admin/codes';
import type { CodeToEdit } from '@/server/queries/codes';
import { SaveBar } from '../save-bar';
import { useForm } from '../use-form';

const LIST = '/admin/codes';

/** One discount code. Above the fields it always says in words what they mean (FR-ADC-01). Null: a new one. */
export function CodeEditor({ code, children }: { code: CodeToEdit | null; children?: ReactNode }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const title = code?.code ?? t('admin.codes.new');
  const place = `unsaved code ${code?.id ?? 'new'}`;
  const { fields, newId, wasChecked, refusal, isFixed, change, submit, bar } = useForm({
    saved: fieldsOf(code),
    shown: code,
    place,
    name: title,
    list: code ? undefined : LIST,
  });
  const id = code?.id ?? newId;
  const { input, wrong } = readCode(fields);
  // Nobody makes a code that is over already. One that has ended meanwhile can still be changed
  if (input.lastDay && input.lastDay < dubaiDay(new Date()) && input.lastDay !== fieldsOf(code).lastDay) {
    wrong.lastDay ??= 'pastBad';
  }
  const [taken, setTaken] = useState<string>(); // the shop has another one with this name
  const isPercent = fields.type === 'PERCENT';
  const isClear = Object.keys(wrong).every((field) => field === 'code'); // what it does can be said

  const save = async (event: FormEvent<HTMLFormElement>) => {
    const isSaved = await submit(event, wrong, async () => {
      const answer = await saveCode({ ...input, id });
      setTaken(!answer.ok && answer.error.field === 'code' ? input.code : undefined);
      return answer;
    });
    if (isSaved && !code) router.replace(`${LIST}/${id}`);
  };

  const errorOf = (name: keyof typeof wrong) => {
    if (name === 'code' && refusal && taken === input.code) return t('admin.codes.exists');
    return wasChecked && wrong[name] ? t(`admin.codes.${wrong[name]}`) : undefined;
  };
  type Typed = 'value' | 'max' | 'min' | 'firstDay' | 'lastDay' | 'limit' | 'per';
  const field = (name: Typed, label: string, more: { type?: HTMLInputTypeAttribute; optional?: boolean } = {}) => (
    <Field
      name={name}
      label={label}
      dir="ltr"
      autoComplete="off"
      inputMode={['value', 'max', 'min'].includes(name) ? 'decimal' : 'numeric'}
      value={fields[name]}
      onChange={({ target }) => change({ [name]: target.value })}
      error={errorOf(name)}
      enterKeyHint="next"
      {...more}
    />
  );
  return (
    <form onSubmit={save} onKeyDown={goOn} noValidate>
      <div className="sheet" inert={isFixed}>
        <div>
          <div className="flex items-center gap-4">
            <Back to={LIST} />
            <h1>{code ? <bdi dir="ltr">{title}</bdi> : title}</h1>
          </div>
          <p role="status" className="text-muted mt-1 min-h-6">
            {isClear && sayCode(t, locale, input, sayDays(t, locale, input, new Date()))}
          </p>
        </div>
        <section className="fields max-w-[640px]">
          <Field
            name="code"
            label={t('admin.codes.code')}
            dir="ltr"
            lang="en"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={40}
            value={fields.code}
            onChange={({ target }) => change({ code: target.value })}
            onBlur={() => change({ code: cleanCode(fields.code) })}
            hint={errorOf('code') ? undefined : t('admin.codes.codeHint')} // it would say the same twice
            error={errorOf('code')}
            enterKeyHint="next"
          />
          <fieldset className="min-w-0">
            <legend className="mb-1.5 font-medium text-[.9375rem]">{t('admin.codes.kind')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['PERCENT', 'FIXED'] as const).map((type) => (
                <ChoiceCell
                  key={type}
                  name="type"
                  label={t(type === 'PERCENT' ? 'admin.codes.percent' : 'admin.codes.fixed')}
                  checked={fields.type === type}
                  onChange={() => change({ type })}
                />
              ))}
            </div>
          </fieldset>
          <div className="fields mt-0 grid-cols-2">
            {field('value', t(isPercent ? 'admin.codes.percentValue' : 'admin.codes.value'))}
            {isPercent && field('max', t('admin.codes.max'), { optional: true })}
            {field('min', t('admin.codes.min'), { optional: true })}
          </div>
          <div className="fields mt-0 grid-cols-2">
            {field('firstDay', t('admin.codes.from'), { type: 'date', optional: true })}
            {field('lastDay', t('admin.codes.to'), { type: 'date', optional: true })}
            {field('limit', t('admin.codes.limit'), { optional: true })}
            {field('per', t('admin.codes.per'))}
          </div>
          <Switch
            label={t('admin.codes.who')}
            hint={t('admin.codes.whoHint')}
            checked={fields.assignedOnly}
            onChange={({ target }) => change({ assignedOnly: target.checked })}
          />
          <Switch
            label={t('admin.codes.active')}
            checked={fields.isActive}
            onChange={({ target }) => change({ isActive: target.checked })}
          />
        </section>
        {children}
      </div>
      <SaveBar {...bar} />
    </form>
  );
}
