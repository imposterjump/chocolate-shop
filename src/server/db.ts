import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '@/generated/prisma/client';
import { env } from '@/lib/env';

const connect = () =>
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: env.DATABASE_URL,
      max: 20,
      // A database that is there and never answers: an error page after a while, not a page that loads for ever. The first
      // also ends the waiting for a free connection, so it is longer than any rush has needed (P6-01)
      connectionTimeoutMillis: 10_000,
      query_timeout: 15_000,
      // In between, PostgreSQL itself ends a transaction that we have given up. Our "undo" may never have reached it, and
      // the next customer would get the same connection, in the middle of somebody else's order
      options: '-c transaction_timeout=12000',
    }),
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
