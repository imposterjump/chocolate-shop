/** Tests delete data, so they only ever touch a database whose name ends with _test. */
export function testDatabaseUrl() {
  try {
    process.loadEnvFile();
  } catch {
    // No .env: the variables are already set.
  }
  const url = new URL(process.env.DATABASE_URL ?? 'postgresql://shop:shop@localhost:5432/shop');
  if (!url.pathname.endsWith('_test')) url.pathname += '_test';
  return url.href;
}
