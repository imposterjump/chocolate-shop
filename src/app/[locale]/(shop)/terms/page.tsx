import { LegalPage, legalMeta } from '@/components/shop/legal-page';

export const generateMetadata = () => legalMeta({ page: 'terms' });

export default function Terms() {
  return <LegalPage page="terms" />;
}
