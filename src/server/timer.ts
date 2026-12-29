import 'server-only';
import { db } from './db';
import { log, traceOf } from './log';
import { forgetDevices, forgetLimits, removeLostPhotos } from './services/cleanup';
import { expireUnpaidOrders } from './services/payments';

const JOBS = { expireUnpaidOrders, removeLostPhotos, forgetLimits, forgetDevices };

/** Every job on its own: one that breaks does not stop the others, and none of them stops the shop. */
export async function runJobs(now: Date) {
  for (const [job, run] of Object.entries(JOBS)) {
    await run(db, now).catch((error) => log.error({ job, ...traceOf(error) }, 'job failed'));
  }
}

/** Once a minute, counted from the end of the last run. A second copy of the app does no harm (ARCHITECTURE 14). */
export function startTimer() {
  setTimeout(() => runJobs(new Date()).then(startTimer), 60_000);
}
