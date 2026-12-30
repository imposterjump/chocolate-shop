import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CodeEditor } from '@/components/admin/codes/editor';
import { TextLink } from '@/components/ui/link-button';
import { getCode, listHolders } from '@/server/queries/codes';
import { requireRole } from '@/server/session';

type Props = { params: Promise<{ id: string }> };

/** Null at the address of a new one. */
async function open({ params }: Props) {
  const { id } = await params;
  const code = id === 'new' ? null : await getCode(id);
  if (!code && id !== 'new') notFound();
  return code;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  await requireRole('owner');
  const [code, t] = await Promise.all([open(props), getTranslations('admin.codes')]);
  return { title: code?.code ?? t('new') };
}

export default async function CodePage(props: Props) {
  await requireRole('owner');
  const [code, t] = await Promise.all([open(props), getTranslations('admin.codes')]);
  const { clients, count } = code ? await listHolders(code.id) : { clients: [], count: 0 };
  return (
    <CodeEditor key={code?.id} code={code}>
      {count > 0 && (
        <section>
          <h2>{t('has')}</h2>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-4.5">
            {clients.map(({ id, name }) => (
              <li key={id} className="wrap-anywhere">
                <TextLink href={`/admin/clients/${id}`}>
                  <bdi>{name}</bdi>
                </TextLink>
              </li>
            ))}
            {count > clients.length && <li className="text-muted">{t('others', { count: count - clients.length })}</li>}
          </ul>
        </section>
      )}
    </CodeEditor>
  );
}
