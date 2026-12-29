import { LegalPage, legalMeta } from '@/components/shop/legal-page';

export const generateMetadata = () => legalMeta({ page: 'privacy' });

export default function Privacy() {
  return <LegalPage page="privacy" />;
}
