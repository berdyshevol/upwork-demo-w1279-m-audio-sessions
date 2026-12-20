import { cookies } from 'next/headers';
import { normalizeHistory, type HistoryEntry } from './session';
import { fromBase64Url, toBase64Url } from './share';

const COOKIE = 'solis-history';
// Browsers cap a cookie near 4 KB. base64url keeps non-Latin text compact.
const MAX_BYTES = 3500;

export async function readHistory(): Promise<HistoryEntry[]> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return [];
  try {
    return normalizeHistory(JSON.parse(new TextDecoder().decode(fromBase64Url(raw))));
  } catch {
    return [];
  }
}

/** Route handlers only: cookies cannot be written during a render. */
export async function writeHistory(next: HistoryEntry[]): Promise<HistoryEntry[]> {
  let kept = normalizeHistory(next);
  const encode = () => toBase64Url(new TextEncoder().encode(JSON.stringify(kept)));
  while (kept.length > 1 && encode().length > MAX_BYTES) kept = kept.slice(1);
  (await cookies()).set(COOKIE, encode(), {
    path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === 'production',
  });
  return kept;
}
