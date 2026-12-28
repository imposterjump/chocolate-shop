// biome-ignore-all lint/style/noJsxLiterals: style page, a tool for the team that is never online
'use client';

import { useState } from 'react';
import { ChoiceCell } from '@/components/ui/choice-cell';
import { Field } from '@/components/ui/field';
import { Fold } from '@/components/ui/fold';
import { OptionRow, Options } from '@/components/ui/option-row';
import { Price } from '@/components/ui/price';
import { Quantity } from '@/components/ui/quantity';
import { Switch } from '@/components/ui/switch';

/** Two texts per place, because the page is judged in both languages. */
export function Choices({ arabic }: { arabic: boolean }) {
  const say = (en: string, ar: string) => (arabic ? ar : en);
  const [size, setSize] = useState('9');
  const [slot, setSlot] = useState('15');
  const [count, setCount] = useState(1);
  const [limit, setLimit] = useState(false);
  const sizes = [
    { id: '9', name: say('9 pieces', '9 حبات'), fils: 9500 },
    { id: '16', name: say('16 pieces', '16 حبة'), fils: 16500 },
    { id: '25', name: say('25 pieces', '25 حبة'), fils: 24000, out: true },
    { id: '36', name: say('36 pieces', '36 حبة'), fils: 31250 },
  ];
  const row = ({ id, name, fils, out }: (typeof sizes)[number], group: string) => (
    <OptionRow
      key={id}
      type="radio"
      name={group}
      value={id}
      label={name}
      end={out ? say('Sold out', 'نفدت الكمية') : <Price fils={fils} />}
      disabled={out}
      checked={size === id}
      onChange={() => setSize(id)}
    />
  );
  return (
    <div className="grid max-w-md gap-10">
      <Options question={say('Size', 'الحجم')} cells>
        {sizes.slice(0, 3).map((one) => row(one, 'three'))}
      </Options>
      <Options question={say('Size', 'الحجم')} cells>
        {sizes.map((one) => row(one, 'four'))}
      </Options>
      <Options question={say('Only one size', 'حجم واحد')}>
        <OptionRow label={say('One size only', 'حجم واحد فقط')} end={<Price fils={9500} />} />
      </Options>
      <Options question={say('Payment', 'الدفع')}>
        <OptionRow type="radio" name="pay" label={say('Cash on delivery', 'الدفع نقدًا عند الاستلام')} defaultChecked />
        <OptionRow
          type="radio"
          name="pay"
          label={say('Card', 'بطاقة')}
          hint={say('On the next page', 'في الصفحة التالية')}
        />
      </Options>
      <Fold
        title={say('Make it a gift', 'اجعلها هدية')}
        hint={say('A name in chocolate, a ribbon, a card', 'اسم بالشوكولاتة، شريط، بطاقة')}
      >
        <OptionRow type="checkbox" label={say('Gift ribbon', 'شريط هدية')} end={<Price fils={1000} />} />
        <OptionRow
          type="checkbox"
          label={say('Greeting card', 'بطاقة تهنئة')}
          hint={say('We write it by hand', 'نكتبها بخط اليد')}
          end={<Price fils={800} />}
        />
      </Fold>
      <fieldset className="grid min-w-0 grid-cols-3 gap-2">
        <legend className="mb-2 font-medium">{say('Day', 'اليوم')}</legend>
        <ChoiceCell name="day" above={say('Today', 'اليوم')} label={say('28 Dec', '28 ديسمبر')} defaultChecked />
        <ChoiceCell name="day" above={say('Tomorrow', 'غدًا')} label={say('29 Dec', '29 ديسمبر')} />
        <ChoiceCell
          name="day"
          above={say('Wed', 'الأربعاء')}
          label={say('30 Dec', '30 ديسمبر')}
          reason={say('Full', 'محجوز')}
        />
      </fieldset>
      <fieldset className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
        <legend className="mb-2 font-medium">{say('Time', 'الوقت')}</legend>
        {['9', '12', '15', '18'].map((hour, i) => (
          <ChoiceCell
            key={hour}
            name="slot"
            value={hour}
            label={`${hour}:00`}
            reason={i === 0 ? say('Too late', 'انتهى') : i === 1 ? say('Full', 'محجوز') : undefined}
            checked={slot === hour}
            onChange={() => setSlot(hour)}
          />
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <Quantity
          value={count}
          max={3}
          onChange={(value) => {
            setCount(value);
            setLimit(false);
          }}
          onLimit={() => setLimit(true)}
        />
        <Quantity value={50} max={50} onChange={() => {}} onLimit={() => {}} />
        {limit && <span className="text-warn">{say('Only 3 left', 'بقيت 3 فقط')}</span>}
      </div>
      <Field label={say('Name', 'الاسم')} autoComplete="name" enterKeyHint="next" />
      <Field
        label={say('Mobile', 'رقم الهاتف المتحرك')}
        type="tel"
        autoComplete="tel"
        dir="ltr"
        defaultValue="050 12"
        error={
          <>
            {say('Enter a UAE mobile, for example ', 'اكتب رقم هاتف متحرك إماراتيًا، مثل ')}
            <bdi dir="ltr" className="whitespace-nowrap">
              050 123 4567
            </bdi>
            {say('. We only call when the driver cannot find you.', '. لا نتصل إلا إذا لم يجدك السائق.')}
          </>
        }
      />
      <Field
        label={say(
          'A label of about sixty characters that has to break into two',
          'اسم حقل طويل من نحو ستين حرفًا يجب أن ينقسم إلى سطرين هنا',
        )}
        lines={3}
        optional
        maxLength={200}
        hint={say('Up to 200 characters.', 'حتى 200 حرف.')}
      />
      <Switch label={say('Take orders', 'استقبال الطلبات')} hint={say('Works at once', 'يعمل فورًا')} defaultChecked />
      <Switch label={say('Show the old price', 'إظهار السعر القديم')} />
    </div>
  );
}
