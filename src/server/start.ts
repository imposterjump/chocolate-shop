import 'server-only';
import { log } from './log';

try {
  const { env } = await import('@/lib/env');
  const { startTimer } = await import('./timer');
  startTimer();
  log.info({ env: env.APP_ENV }, 'server started');
} catch (error) {
  // Next.js would keep running and answer every page with an error. Stop instead, so Docker shows it.
  log.fatal(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
