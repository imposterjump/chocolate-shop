import type { AccountCode } from '@/server/queries/account';
import { CodeWords } from './code-words';
import { UseCode } from './use-code';

/** The codes of an account (FR-ACC-03). */
export const Codes = ({ codes, now }: { codes: AccountCode[]; now: Date }) => (
  <ul className="past">
    {codes.map((code) => (
      <li key={code.id}>
        <b dir="ltr">{code.code}</b>
        <span>
          <CodeWords code={code} now={now} />
        </span>
        <UseCode code={code.code} />
      </li>
    ))}
  </ul>
);
