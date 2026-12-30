import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const language = createMiddleware(routing);

/** PostgreSQL cannot hold the character with the number 0, and Next.js fails at a % that stands for nothing. */
function isBroken({ url, nextUrl }: NextRequest) {
  try {
    return url.includes('%00') || !decodeURIComponent(nextUrl.pathname);
  } catch {
    return true;
  }
}

/** Sends visitors to /en or /ar and sets the security policy. It never decides who may see a page. */
export default function proxy(request: NextRequest) {
  if (isBroken(request)) return new Response(null, { status: 400 });

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const evalInDev = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalInDev}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "worker-src 'self'", // public/sw.js
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com https://appleid.apple.com",
  ].join('; ');

  // Next.js reads the nonce from the request and puts it on its own scripts.
  request.headers.set('x-nonce', nonce);
  request.headers.set('content-security-policy', policy);
  const response = language(request);
  response.headers.set('content-security-policy', policy);
  // A CDN hides email addresses with a script of its own, which the policy refuses. So it must not change a page, nor keep
  // one. Not in cache-control: there the same words switch off our own compression
  response.headers.set('cdn-cache-control', 'private, no-store, no-transform');
  return response;
}

// Everything but files, and below a language there are none: /ar/a.b is a page that does not exist
export const config = { matcher: ['/((?!api|media|_next|.*\\..*).*)', '/(en|ar)/:path*'] };
