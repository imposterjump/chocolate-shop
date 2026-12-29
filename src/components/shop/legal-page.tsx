import { getTranslations } from 'next-intl/server';
import { env } from '@/lib/env';
import { TextPage } from './text-page';

type Props = { page: 'refunds' | 'privacy' | 'terms' };

export async function legalMeta({ page }: Props) {
  const t = await getTranslations('info');
  return { title: t(`${page}.title`), description: t(`${page}.p1`) };
}

/** Until an adviser has checked these texts, they say that they are a draft (NFR-LEG-02). */
export async function LegalPage({ page }: Props) {
  const t = await getTranslations('info');
  const blocks = [
    [t(`${page}.h1`), t(`${page}.p1`)],
    [t(`${page}.h2`), t(`${page}.p2`)],
    [t(`${page}.h3`), t(`${page}.p3`)],
    ...(page === 'privacy' ? [[t('privacy.h4'), t('privacy.p4')]] : []),
  ];
  return (
    <TextPage title={t(`${page}.title`)}>
      {env.APP_ENV !== 'production' && <p className="text-warn">{t('draft')}</p>}
      {blocks.map(([title, text]) => (
        <section key={title}>
          <h2 className="display">{title}</h2>
          <p>{text}</p>
        </section>
      ))}
    </TextPage>
  );
}
