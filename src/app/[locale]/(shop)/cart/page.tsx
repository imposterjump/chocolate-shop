import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Cart } from '@/components/shop/cart/cart';
import { clientTexts } from '@/i18n/client-texts';
import { getShop } from '@/server/queries/shop';
import { pickBoxes } from '@/server/rules/shop';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('cart');
  return { title: t('title'), robots: { index: false } };
}

/** Only the frame comes from the server. What is in the cart is known to the browser alone. */
export default async function CartPage() {
  const [box] = pickBoxes(await getShop());
  const { slug = '', ground = 'PLAIN', hasPlaque = false, images: [photo = null] = [] } = box ?? {};
  return (
    <NextIntlClientProvider messages={await clientTexts('common', 'errors', 'cart')}>
      <Cart idle={{ slug, ground, hasPlaque, photo }} />
    </NextIntlClientProvider>
  );
}
