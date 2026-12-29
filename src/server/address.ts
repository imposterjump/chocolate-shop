import 'server-only';
import { headers } from 'next/headers';

/** From which address somebody asks. Our own proxy writes the last value, everything before it anybody could make up. */
export const addressOfVisitor = async () => (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? '';
