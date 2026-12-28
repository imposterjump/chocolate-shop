import 'server-only';
import pino from 'pino';

const log = pino();

try {
  const { env } = await import('@/lib/env');
  log.info({ env: env.APP_ENV }, 'server started');
  // Phase 3 starts the minute timer here.
} catch (error) {
  // Next.js would keep running and answer every page with an error. Stop instead, so Docker shows it.
  log.fatal(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
