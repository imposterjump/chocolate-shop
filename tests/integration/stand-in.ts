import { db } from '@/server/db';

/**
 * PostgreSQL inside of Node.js, as long as there is no Docker on this PC. It answers one question after the other, so what
 * happens at the same moment cannot be tried there.
 */
export async function isStandIn() {
  const [row] = await db.$queryRaw<{ version: string }[]>`SELECT version()`;
  return row?.version.includes('emcc') ?? false;
}
