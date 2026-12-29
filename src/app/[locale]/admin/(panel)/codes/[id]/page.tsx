import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CodeEditor } from '@/components/admin/codes/editor';
import { getCode } from '@/server/queries/codes';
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
  const code = await open(props);
  return <CodeEditor key={code?.id} code={code} />;
}
