import { env } from '@/lib/env';
import { exactMoney } from '@/lib/money';
import { type PhotoInfo, photoWidths } from '@/lib/photo';

type Props = { name: string; text: string; photos: PhotoInfo[]; fils: number; canBeOrdered: boolean };

/** What a search engine shows beside the link: photo, price and whether it can be ordered now. */
export function ProductData({ name, text, photos, fils, canBeOrdered }: Props) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description: text,
    image: photos.map(({ key, width }) => `${env.APP_URL}/media/${key}/${photoWidths(width).at(-1)}.avif`),
    offers: {
      '@type': 'Offer',
      price: exactMoney(fils),
      priceCurrency: 'AED',
      availability: `https://schema.org/${canBeOrdered ? 'InStock' : 'OutOfStock'}`,
    },
  };
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: data, not a program, and no "<" can end it early
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', '\\u003c') }}
    />
  );
}
