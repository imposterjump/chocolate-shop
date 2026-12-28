import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  // No .env inside Docker: the variables are already set.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' }, // empty while an image is built, `prisma generate` does not need it
});
