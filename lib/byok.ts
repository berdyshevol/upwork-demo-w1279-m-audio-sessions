export const KEY_HINT = 'Choose a provider and paste your API key in Settings to enable live AI.';

export const PROVIDERS = {
  anthropic: { label: 'Anthropic', models: ['claude-haiku-4-5', 'claude-sonnet-4-6', 'claude-opus-4-7'] },
  openai: { label: 'OpenAI', models: ['gpt-4o-mini', 'gpt-4o', 'o1-mini'] },
  google: { label: 'Google', models: ['gemini-2.0-flash', 'gemini-2.5-pro'] },
} as const;
export type ProviderId = keyof typeof PROVIDERS;
/** "mock" is never offered in Settings; the test suite seeds it. */
export interface Byok { provider: ProviderId | 'mock'; apiKey: string; model: string }

const KEY = 'byok';
const listeners = new Set<() => void>();

export function parseByok(raw: string | null): Byok | null {
  try {
    const v = JSON.parse(raw ?? 'null');
    const known = v && (v.provider === 'mock' || Object.hasOwn(PROVIDERS, v.provider));
    return known && typeof v.apiKey === 'string' && v.apiKey && typeof v.model === 'string' ? v : null;
  } catch {
    return null;
  }
}

export const readRaw = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};
export function saveByok(v: Byok | null) {
  if (v) localStorage.setItem(KEY, JSON.stringify(v));
  else localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}
export function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener('storage', l);
  return () => { listeners.delete(l); window.removeEventListener('storage', l); };
}
