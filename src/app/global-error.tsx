'use client';

import { useTransition } from 'react';
import { digestOf } from '@/components/ui/crash';
import ar from '../../messages/ar/common.json';
import en from '../../messages/en/common.json';

type Props = { error: unknown; retry: () => void };

/** Only when the frame around all pages breaks. Then there is no language, no style and no font, so it needs none. */
export default function GlobalError({ error, retry }: Props) {
  const code = digestOf(error);
  const [isTrying, startTrying] = useTransition();
  return (
    <html lang="en" style={{ colorScheme: 'light dark', font: '1rem/1.6 system-ui' }}>
      <body style={{ display: 'flex', flexWrap: 'wrap', gap: '3rem', padding: '20svh 1.5rem' }}>
        <title>{en.crash.title}</title>
        {[en, ar].map((text) => (
          <section
            key={text.crash.title}
            lang={text === ar ? 'ar' : 'en'}
            dir={text === ar ? 'rtl' : 'ltr'}
            style={{ flex: '1 1 16rem' }}
          >
            <h1 style={{ fontSize: '1.5rem' }}>{text.crash.title}</h1>
            <p>{text.crash.text}</p>
            <button
              type="button"
              disabled={isTrying}
              onClick={() => startTrying(retry)}
              style={{ font: 'inherit', padding: '.6rem 1.5rem' }}
            >
              {text.do.tryAgain}
            </button>
            {code && <p>{text.crash.reference.replace('{code}', code)}</p>}
          </section>
        ))}
      </body>
    </html>
  );
}
