import 'server-only';
import { once } from 'node:events';
import { buffer } from 'node:stream/consumers';
import { crc32, createDeflateRaw } from 'node:zlib';

type File = { name: string; text: Iterable<string> | AsyncIterable<string> };

/** Files in one zip archive. They are read one after the other, and only what is compressed already stays in memory. */
export async function zip(files: File[]) {
  const parts: Buffer[] = [];
  const list: Buffer[] = []; // stands at the end and says where each file begins
  let at = 0;
  for (const { name, text } of files) {
    const { size, sum, packed } = await pack(text);
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0); // needs version 2.0
    about.writeUInt16LE(8, 4); // compressed the usual way
    about.writeUInt16LE(0x21, 8); // 1 January 1980, the first day there is
    about.writeUInt32LE(sum, 10);
    about.writeUInt32LE(packed.length, 14);
    about.writeUInt32LE(size, 18);
    about.writeUInt16LE(name.length, 22);
    const place = Buffer.alloc(14);
    place.writeUInt32LE(at, 10);
    parts.push(Buffer.from('PK\x03\x04'), about, Buffer.from(name), packed);
    list.push(Buffer.from('PK\x01\x02\x14\x00'), about, place, Buffer.from(name));
    at += 4 + about.length + name.length + packed.length;
  }
  const end = Buffer.alloc(18);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(
    list.reduce((sum, { length }) => sum + length, 0),
    8,
  );
  end.writeUInt32LE(at, 12);
  return Buffer.concat([...parts, ...list, Buffer.from('PK\x05\x06'), end]);
}

async function pack(text: File['text']) {
  const file = createDeflateRaw();
  const packed = buffer(file);
  let [size, sum] = [0, 0];
  for await (const part of text) {
    const bytes = Buffer.from(part);
    size += bytes.length;
    sum = crc32(bytes, sum);
    if (!file.write(bytes)) await once(file, 'drain');
  }
  file.end();
  return { size, sum, packed: await packed };
}
