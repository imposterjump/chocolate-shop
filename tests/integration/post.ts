import { createServer, type Socket } from 'node:net';

// A mail server of a few lines, for the tests about messages. It keeps what it gets

export type Letter = { to: string; subject: string; body: string };

/** Subjects and texts that are not plain English come in code. */
const words = (text: string) =>
  text.replace(/=\?UTF-8\?([BQ])\?(.*?)\?=\s*/gi, (_, kind, code) =>
    kind.toUpperCase() === 'B'
      ? Buffer.from(code, 'base64').toString()
      : decodeURIComponent(code.replaceAll('_', ' ').replace(/=([0-9A-F]{2})/g, '%$1')),
  );

/** isSilent: it takes the call and never says a word. refuses: it does not take a letter to this address. */
export async function openPost({ isSilent = false, refuses = '' } = {}) {
  const letters: Letter[] = [];
  const open = new Set<Socket>();
  const server = createServer((socket) => {
    open.add(socket);
    socket.on('error', () => {});
    socket.on('close', () => open.delete(socket));
    if (isSilent) return;
    let to = '';
    let data: string | null = null;
    let rest = '';
    socket.write('220 post\r\n');
    socket.on('data', (chunk) => {
      rest += chunk;
      for (let end = rest.indexOf('\r\n'); end >= 0; end = rest.indexOf('\r\n')) {
        const line = rest.slice(0, end);
        rest = rest.slice(end + 2);
        if (data !== null) {
          if (line !== '.') {
            data += `${line}\r\n`;
            continue;
          }
          const subject = /^Subject: (.*(?:\r\n[ \t].*)*)/m.exec(data)?.[1] ?? '';
          letters.push({ to, subject: words(subject).replace(/\r\n/g, ''), body: data });
          data = null;
          socket.write('250 ok\r\n');
        } else if (/^EHLO/i.test(line)) socket.write('250 post\r\n');
        else if (/^RCPT TO:<(.*)>/i.test(line)) {
          to = /<(.*)>/.exec(line)?.[1] ?? '';
          socket.write(to === refuses ? `550 nobody is called ${to}\r\n` : '250 ok\r\n');
        } else if (/^DATA/i.test(line)) {
          data = '';
          socket.write('354 go on\r\n');
        } else socket.write('250 ok\r\n');
      }
    });
  });
  await new Promise<void>((done) => server.listen(Number(process.env.SMTP_PORT), '127.0.0.1', done));
  const close = () =>
    new Promise((done) => {
      server.close(done);
      for (const socket of open) socket.destroy();
    });
  return { letters, close };
}
