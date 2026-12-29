import { LegalPage, legalMeta } from '@/components/shop/legal-page';

export const generateMetadata = () => legalMeta({ page: 'refunds' });

export default function Refunds() {
  return <LegalPage page="refunds" />;
}
