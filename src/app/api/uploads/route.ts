import { env } from '@/lib/env';
import { UPLOAD_MAX_BYTES } from '@/lib/limits';
import { type Failure, fail } from '@/lib/result';
// biome-ignore lint/style/noRestrictedImports: an address that changes something is wired like an action
import { db } from '@/server/db';
import { log, traceOf } from '@/server/log';
import { savePhoto } from '@/server/services/photos';
import { currentUser, may } from '@/server/session';

/** One photo, as the whole body of the request: an action accepts only 1 MB. It belongs to no chocolate until "Save". */
export async function POST(request: Request) {
  // Another website could let the owner's browser send something, with the owner's cookie. It cannot change this line
  const isOurs = request.headers.get('origin') === new URL(env.APP_URL).origin;
  try {
    if (!isOurs || !may(await currentUser(), 'owner')) return refuse(403, { code: 'NOT_ALLOWED' });
    const isTooLarge = Number(request.headers.get('content-length')) > UPLOAD_MAX_BYTES;
    const file = isTooLarge ? null : await read(request.body);
    if (!file) return refuse(413, { code: 'VALIDATION', field: 'size' });
    const result = await savePhoto(db, file);
    return result.ok ? Response.json(result, { status: 201 }) : refuse(400, result.error);
  } catch (error) {
    // Whoever leaves the page or loses the connection ends the upload, that is no error
    if (!request.signal.aborted) log.error({ action: 'upload', ...traceOf(error) }, 'action failed');
    return refuse(500, { code: 'UNKNOWN' });
  }
}

const refuse = (status: number, error: Failure) => Response.json(fail(error), { status });

/** Reads no further than the limit, whatever the header said. */
async function read(body: ReadableStream<Uint8Array> | null) {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of body ?? []) {
    size += part.length;
    if (size > UPLOAD_MAX_BYTES) return null;
    parts.push(part);
  }
  return Buffer.concat(parts);
}
