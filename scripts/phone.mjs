// A copy of the shop with a public address, to try it on a phone that is not in this house. Invented data only.
//
//   npm run phone                 starts it, or brings the running one up to date: same address, same data
//   npm run phone -- stop         ends it, the data stay for the next time
//
// Cloudflare gives the addresses, without an account, and new ones whenever the tunnels start again.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import webpush from 'web-push';

const SETTINGS = '.env.phone';

const compose = (...args) =>
  execFileSync(
    'docker',
    ['compose', '-f', 'compose.yaml', '-f', 'compose.phone.yaml', '--env-file', SETTINGS, '--profile', 'app', ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  );

function writeSettings(from, values) {
  let text = readFileSync(from, 'utf8');
  for (const [key, value] of Object.entries(values)) {
    text = text.replace(new RegExp(`^${key}=.*$`, 'm'), () => `${key}=${value}`);
  }
  writeFileSync(SETTINGS, text);
}

/** Tries once a second. */
async function waitFor(what, minutes, attempt) {
  for (let second = 0; second < minutes * 60; second++) {
    const answer = await attempt();
    if (answer) return answer;
    await sleep(1000);
  }
  throw new Error(`${what} did not come. Look into: docker compose -p phone logs`);
}

const addressOf = (tunnel) =>
  waitFor(`The address of ${tunnel}`, 1, () =>
    compose('logs', '--no-log-prefix', tunnel)
      .match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/g)
      ?.at(-1),
  );

if (process.argv[2] === 'stop') {
  compose('down');
  process.exit();
}

if (!existsSync(SETTINGS)) {
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  writeSettings('.env.example', {
    APP_ENV: 'staging',
    BETTER_AUTH_SECRET: randomBytes(32).toString('base64'),
    OWNER_EMAIL: 'owner@example.com',
    OWNER_PASSWORD: randomBytes(8).toString('hex'),
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: 'mailto:hello@example.com',
  });
}

compose('rm', '--force', 'tunnel', 'mail-tunnel'); // takes only those that have stopped, their addresses are gone
compose('up', '--detach', 'tunnel', 'mail-tunnel');
const shop = await addressOf('tunnel');
const mailbox = await addressOf('mail-tunnel');
writeSettings(SETTINGS, { APP_URL: shop }); // nobody can sign in under another address than this one
compose('build');
compose('run', '--rm', 'migrate'); // while this works, and if it fails, the shop from before goes on
const orders = compose('exec', '-T', 'db', 'psql', '-U', 'shop', '-Atc', 'SELECT count(*) FROM "Order"');
if (Number(orders) === 0) {
  // Only an empty shop gets the samples: later they would come back where somebody has changed or removed them
  compose('run', '--rm', 'migrate', 'sh', '-c', 'npm run db:seed && chown -R node:node /data/uploads');
}
compose('up', '--detach', '--wait', '--no-deps', 'app', 'mail');
console.log(`
Shop      ${shop}
Admin     ${shop}/en/admin
Mailbox   ${mailbox}
The owner's name and password, for the admin and for the mailbox: ${SETTINGS}

A new address can take ten minutes until the internet knows it. Waiting …`);
await waitFor('The shop', 20, () =>
  fetch(`${shop}/api/health`).then(
    ({ ok }) => ok,
    () => false,
  ),
);
console.log('It answers.');
