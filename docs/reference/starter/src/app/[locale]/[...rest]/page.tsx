import { notFound } from 'next/navigation';

// Unknown addresses reach our own 404 page only through this file.
export default function Unknown() {
  notFound();
}
