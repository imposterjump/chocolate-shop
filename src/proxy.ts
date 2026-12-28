import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const language = createMiddleware(routing);

/** Sends visitors to /en or /ar and sets the security policy. It never decides who may see a page. */
export default function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const evalInDev = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalInDev}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com https://appleid.apple.com",
  ].join('; ');

  // Next.js reads the nonce from the request and puts it on its own scripts.
  request.headers.set('x-nonce', nonce);
  request.headers.set('content-security-policy', policy);
  const response = language(request);
  response.headers.set('content-security-policy', policy);
  return response;
}

export const config = { matcher: ['/((?!api|media|_next|.*\\..*).*)'] };
