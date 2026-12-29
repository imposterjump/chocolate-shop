import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '@/generated/prisma/client';
import { env } from '@/lib/env';

const connect = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 20 }),
    // How long a service waits for a free connection in a rush, and how long it may take then
    transactionOptions: { maxWait: 5000, timeout: 10_000 },
  });

// Live reload loads this file again and again. Keep one client, otherwise the connections run out.
const kept = globalThis as unknown as { db?: ReturnType<typeof connect> };
export const db = kept.db ?? connect();
if (process.env.NODE_ENV !== 'production') kept.db = db;

/** What services take as first argument: the database, or a transaction that is already running. */
export type Db = Prisma.TransactionClient;
/** For a service that begins its own transaction. */
export type Database = typeof db;
