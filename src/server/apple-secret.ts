import 'server-only';
import { sign } from 'node:crypto';
import { readAppleKey } from '@/lib/env';

const APPLE = 'https://appleid.apple.com';
const LONGEST = 180 * 24 * 60 * 60; // Apple refuses more than six months

type AppleKeys = { clientId: string; teamId: string; keyId: string; privateKey: string };

/**
 * Apple hands out no fixed secret: it is a token that we sign with our key. Made at every start and good for 180
 * days: an app that runs longer has to be started again.
 */
export function appleSecret({ clientId, teamId, keyId, privateKey }: AppleKeys, now: Date) {
  const issued = Math.floor(now.getTime() / 1000);
  const head = { alg: 'ES256', kid: keyId };
  const body = { iss: teamId, iat: issued, exp: issued + LONGEST, aud: APPLE, sub: clientId };
  const text = [head, body].map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.');
  const key = readAppleKey(privateKey);
  return `${text}.${sign('sha256', Buffer.from(text), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
