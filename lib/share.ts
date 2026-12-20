import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { normalizeSession, type Session } from './session';

// Vercel rejects URLs past 14 KB; stay clear of it.
export const MAX_ENCODED = 12_000;

export function toBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export const fromBase64Url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export const encodeSession = (s: Session) =>
  toBase64Url(deflateSync(strToU8(JSON.stringify(s)), { level: 9 }));

export function decodeSession(raw: string): Session | null {
  if (raw.length > MAX_ENCODED) return null;
  try {
    return normalizeSession(JSON.parse(strFromU8(inflateSync(fromBase64Url(raw)))));
  } catch {
    return null;
  }
}
