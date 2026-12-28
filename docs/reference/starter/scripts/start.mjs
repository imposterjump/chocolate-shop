// Starts the finished build the way the Docker image does. `next start` does not support standalone builds.
import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const target = resolve('.next/standalone');
if (!existsSync(target)) {
  console.error('There is no build yet. Run "npm run build" first.');
  process.exit(1);
}
try {
  process.loadEnvFile();
} catch {
  // No .env: the variables are already set.
}
cpSync('.next/static', `${target}/.next/static`, { recursive: true });
if (existsSync('public')) cpSync('public', `${target}/public`, { recursive: true });
process.env.PORT ??= new URL(process.env.APP_URL ?? 'http://localhost:3000').port || '3000'; // two copies can run side by side
process.env.UPLOADS_DIR = resolve(process.env.UPLOADS_DIR ?? './uploads'); // server.js changes the folder
await import(pathToFileURL(`${target}/server.js`).href);
