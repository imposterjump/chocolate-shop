import { execSync } from 'node:child_process';
import { testDatabaseUrl } from '../test-database';

// Creates the test database if it is missing and brings it up to date, once per run.
export default function setup() {
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: testDatabaseUrl() }, stdio: 'pipe' });
}
