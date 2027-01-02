import { createPrivateKey } from 'node:crypto';
import { z } from 'zod';

const optional = z.string().optional();

/** The .p8 file of Apple, as it is or in one line with \n. */
export const readAppleKey = (text: string) => createPrivateKey(text.replaceAll('\\n', '\n'));
const isAppleKey = (text: string) => {
  try {
    return readAppleKey(text).asymmetricKeyType === 'ec';
  } catch {
    return false;
  }
};

const schema = z
  .object({
    APP_ENV: z.enum(['local', 'staging', 'production']),
    APP_URL: z.url(),
    DATABASE_URL: z.string().startsWith('postgres'),
    BETTER_AUTH_SECRET: z.string().min(32),
    SMTP_HOST: z.string(),
    SMTP_PORT: z.coerce.number(),
    SMTP_USER: optional,
    SMTP_PASS: optional,
    MAIL_FROM: z.string(),
    STORAGE_DRIVER: z.enum(['local']),
    UPLOADS_DIR: z.string(),
    PAYMENT_PROVIDER: z.enum(['demo']),
    DEMO_SIGN_IN: z.stringbool().default(false),
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
    APPLE_CLIENT_ID: optional,
    APPLE_TEAM_ID: optional,
    APPLE_KEY_ID: optional,
    // Said at the start: otherwise every sign-in would break, the one of the team too
    APPLE_PRIVATE_KEY: z.string().refine(isAppleKey, 'Not a whole key. Put the .p8 file into double quotes').optional(),
    VAPID_PUBLIC_KEY: optional,
    VAPID_PRIVATE_KEY: optional,
    VAPID_SUBJECT: z
      .string()
      .regex(/^(mailto:|https:\/\/)/, 'Has to begin with mailto: or https://')
      .optional(),
    OWNER_EMAIL: optional,
    OWNER_PASSWORD: optional,
  })
  .refine(
    (e) => e.APP_ENV !== 'local' || !e.APP_URL.startsWith('https://'),
    'APP_ENV=local is for this PC only: on a public address the limits against guessing would be far too high',
  )
  .refine((e) => e.APP_ENV !== 'production' || !e.DEMO_SIGN_IN, 'DEMO_SIGN_IN must be off in production')
  .refine(
    (e) => e.APP_ENV !== 'production' || e.APP_URL.startsWith('https://'),
    'APP_URL must start with https:// in production',
  );

type Env = z.infer<typeof schema>;

function read(): Env {
  // `next build` loads every module but serves nothing. The real values exist only when the app runs.
  if (process.env.NEXT_PHASE === 'phase-production-build') return process.env as unknown as Env;

  const filled = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ''));
  const result = schema.safeParse(filled);
  if (result.success) return result.data;
  throw new Error(`The environment is not complete.\n${z.prettifyError(result.error)}`);
}

/** The only place that reads process.env. */
export const env = read();
