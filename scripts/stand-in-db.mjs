// Only until Docker is there: a small PostgreSQL in memory, from a package that Prisma has brought along. Everything in
// it is gone when it ends. How to use it: docs/HANDOFF.md, "Without Docker"
//
//   node scripts/stand-in-db.mjs 5432 5433     one empty database for every port
//
// It has one connection inside. The server of the package passes every message on at once, so with two clients one got
// between "prepare" and "run" of the other, and tests failed with the answers of somebody else. Here every client is
// heard to the end, also to the end of its transaction, before the next one speaks. Nothing ever happens at the same
// moment, so it proves nothing about locks.
import { createServer } from 'node:net';
import { PGlite } from '@electric-sql/pglite';

const code = (letter) => letter.charCodeAt(0);
const PARTS = new Set([...'PBDECH'].map(code)); // of a question in several messages, which ends with "S"
const GOODBYE = code('X');
const READY = code('Z'); // the last message of every answer, with the state of the transaction as its last byte
const IDLE = code('I');
const ASKS_FOR_ENCRYPTION = 80877103;

for (const port of process.argv.slice(2).map(Number)) {
  const db = await PGlite.create();
  const waiting = []; // { client, question }
  let inside = null; // whose transaction is open
  let isBusy = false;

  const work = async () => {
    if (isBusy) return;
    isBusy = true;
    for (;;) {
      const at = inside ? waiting.findIndex(({ client }) => client === inside) : 0;
      if (at < 0 || waiting.length === 0) break;
      const [{ client, question }] = waiting.splice(at, 1);
      const parts = [];
      const options = { onRawData: (data) => parts.push(Buffer.from(data)) };
      await db
        .runExclusive(() => db.execProtocolRawStream(question, options))
        .catch((error) => console.error(port, error.message));
      const answer = Buffer.concat(parts);
      if (!client.destroyed) client.write(answer);
      if (answer.at(-6) === READY) inside = answer.at(-1) === IDLE ? null : client;
      if (inside?.destroyed) await leave();
    }
    isBusy = false;
  };
  const leave = async () => {
    inside = null;
    await db.exec('ROLLBACK');
  };

  const server = createServer((client) => {
    let bytes = Buffer.alloc(0);
    let parts = [];
    let isGreeted = false;
    client.setNoDelay(true);
    client.on('error', () => {}); // a program that was killed
    client.on('close', async () => {
      const others = waiting.filter((one) => one.client !== client);
      waiting.splice(0, waiting.length, ...others);
      if (inside === client && !isBusy) await leave();
      void work();
    });
    client.on('data', (data) => {
      bytes = Buffer.concat([bytes, data]);
      while (bytes.length >= 5) {
        const size = isGreeted ? 1 + bytes.readInt32BE(1) : bytes.readInt32BE(0); // the greeting has no letter
        if (bytes.length < size) break;
        const message = bytes.subarray(0, size);
        bytes = bytes.subarray(size);
        if (!isGreeted && message.readInt32BE(4) === ASKS_FOR_ENCRYPTION) {
          client.write('N');
          continue;
        }
        if (isGreeted && message[0] === GOODBYE) return client.end();
        parts.push(message);
        const isPart = isGreeted && PARTS.has(message[0]);
        isGreeted = true;
        if (isPart) continue;
        waiting.push({ client, question: new Uint8Array(Buffer.concat(parts)) });
        parts = [];
      }
      void work();
    });
  });
  server.listen(port, '127.0.0.1', () => console.log(`ready on ${port}`));
}
