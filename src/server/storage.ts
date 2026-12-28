import 'server-only';
import { createReadStream } from 'node:fs';
import { access, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { ReadableStream as FileStream } from 'node:stream/web'; // the browser's type does not know from()
import { env } from '@/lib/env';

/** Where the photos live. A folder for now, S3 would be a second object with the same three functions. */
interface Storage {
  put(key: string, data: Buffer, type: string): Promise<void>;
  get(key: string): Promise<{ body: ReadableStream; type: string } | null>;
  /** Removes a photo with all its sizes. */
  remove(prefix: string): Promise<void>;
}

const FILE = /^products\/[a-z0-9]+\/\d+\.webp$/;
const FOLDER = /^products\/[a-z0-9]+$/;

/** Nothing but a photo may ever become a path. */
function pathOf(key: string, kind: RegExp) {
  if (!kind.test(key)) throw new Error('This is not the key of a photo');
  return join(env.UPLOADS_DIR, key);
}

/**
 * Opens the file with the first read and closes it when the reader stops, also in the middle. A plain stream opens it
 * at once: when a visitor is gone before the answer begins, nobody reads or closes it, and it stays open for ever.
 */
async function* chunks(path: string) {
  yield* createReadStream(path);
}

export const storage: Storage = {
  async put(key, data) {
    const path = pathOf(key, FILE);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(`${path}.part`, data);
    await rename(`${path}.part`, path); // so nobody ever reads half a file
  },

  async get(key) {
    if (!FILE.test(key)) return null; // the key comes from an address, anybody can type one
    try {
      const path = pathOf(key, FILE);
      await access(path);
      return { body: FileStream.from(chunks(path)) as ReadableStream, type: 'image/webp' };
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
      throw error;
    }
  },

  async remove(prefix) {
    await rm(pathOf(prefix, FOLDER), { recursive: true, force: true });
  },
};
