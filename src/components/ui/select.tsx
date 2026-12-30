import { typedEarly } from '@/lib/typed-early';

type Props<Value extends string> = {
  label: string;
  /** In a form that sends itself */
  name?: string;
  value: Value | '';
  options: (readonly [Value | '', string])[];
  onChange: (value: Value) => void;
};

/** One of a list, opened by the phone in its own way. */
export function Select<Value extends string>({ label, name, value, options, onChange }: Props<Value>) {
  return (
    <label className="grid gap-1.5 text-[.9375rem]">
      <span className="font-medium">{label}</span>
      <span className="select">
        <select
          ref={typedEarly}
          name={name}
          className="input"
          value={value}
          onChange={({ target }) => onChange(target.value as Value)}
        >
          {options.map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
