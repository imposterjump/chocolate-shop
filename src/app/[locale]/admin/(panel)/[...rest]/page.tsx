import { notFound } from 'next/navigation';
import { requireRole } from '@/server/session';

/** Unknown addresses of the admin. A stranger is asked to sign in first, like everywhere else here. */
export default async function UnknownPage() {
  await requireRole('staff');
  notFound();
}

export { UnknownPage as generateMetadata };
