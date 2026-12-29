import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Editor } from '@/components/admin/items/editor';
import { nameIn } from '@/lib/item';
import { getItemToEdit, listPlaces } from '@/server/queries/items';
import { requireRole } from '@/server/session';

type Props = { params: Promise<{ id: string }> };

/** Null at the address of a new one. */
async function open({ params }: Props) {
  const { id } = await params;
  const item = id === 'new' ? null : await getItemToEdit(id);
  if (!item && id !== 'new') notFound();
  return item;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  await requireRole('owner');
  const [item, locale, t] = await Promise.all([open(props), getLocale(), getTranslations('admin.edit')]);
  return { title: nameIn(locale, item, t('new')) };
}

export default async function ItemPage(props: Props) {
  await requireRole('owner');
  const [item, locale, t, places] = await Promise.all([
    open(props),
    getLocale(),
    getTranslations('admin.edit'),
    listPlaces(),
  ]);
  const names = places.map((one) => [one.stagePosition, nameIn(locale, one, t('new'))]);
  return <Editor key={item?.id} item={item} places={Object.fromEntries(names)} />;
}
