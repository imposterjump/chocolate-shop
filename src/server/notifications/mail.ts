import 'server-only';
import nodemailer from 'nodemailer';
import { env } from '@/lib/env';

export type Mail = { subject: string; html: string; text: string };

let post: ReturnType<typeof nodemailer.createTransport> | undefined;

/** Keeps its connections and uses them again. With a password it never speaks without encryption. */
export async function sendMail(to: string, mail: Mail) {
  post ??= nodemailer.createTransport({
    pool: true,
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    requireTLS: Boolean(env.SMTP_USER),
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await post.sendMail({ from: env.MAIL_FROM, to, ...mail });
}
