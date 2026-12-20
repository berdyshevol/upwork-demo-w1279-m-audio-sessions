export const TONES = [
  { id: 'warm', label: 'Warm', hint: 'A close friend, unhurried', direction: 'tender and close, like a trusted friend speaking softly', pace: 1 },
  { id: 'calm', label: 'Calm', hint: 'Even, quiet, long pauses', direction: 'even, quiet and spacious, with short sentences and long pauses', pace: 1.4 },
  { id: 'energizing', label: 'Energizing', hint: 'Bright, forward, brisk', direction: 'bright and forward-moving, with active verbs and brisk pauses', pace: 0.6 },
  { id: 'poetic', label: 'Poetic', hint: 'Image-led, a little strange', direction: 'image-led and lyrical, with concrete sensory detail and no cliché', pace: 1.2 },
] as const;
export type ToneId = (typeof TONES)[number]['id'];
export const toneOf = (id: ToneId) => TONES.find((t) => t.id === id)!;

export const SEGMENTS = [
  { kind: 'grounding', label: 'Grounding', purpose: 'Settles the breath and arrives in the body.' },
  { kind: 'visualization', label: 'Visualization', purpose: 'Walks through a scene where the aspiration is already true.' },
  { kind: 'affirmation', label: 'Affirmation', purpose: 'Meets the old belief and offers words to hold instead.' },
  { kind: 'integration', label: 'Integration', purpose: 'Carries one small piece of it back into the day.' },
] as const;
export type SegmentKind = (typeof SEGMENTS)[number]['kind'];

export interface Profile { name: string; aspiration: string; belief: string; tone: ToneId }
export interface Line { say: string; pause: number }
export interface Segment { kind: SegmentKind; lines: Line[] }
export interface Script { themes: string[]; segments: Segment[] }
export type Source = 'live' | 'shared' | 'fallback' | 'mock';
export interface Session extends Script { profile: Profile; source: Source; avoided: string[] }
export interface HistoryEntry { themes: string[]; opening: string }

export const LIMITS = { name: 40, aspiration: 160, belief: 160 };

/* Everything below treats its input as untrusted: model output, request bodies,
   cookies and share links all pass through the same normalizers. */

const rec = (x: unknown): Record<string, unknown> =>
  x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const text = (x: unknown, max: number) =>
  typeof x === 'string' ? [...x.replace(/\s+/g, ' ').trim()].slice(0, max).join('') : '';

export const themeKey = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/s$/, '');

export function uniqueThemes(x: unknown, max: number): string[] {
  const seen = new Map<string, string>();
  for (const t of list(x)) {
    const clean = text(t, 40);
    if (clean && !seen.has(themeKey(clean))) seen.set(themeKey(clean), clean);
  }
  return [...seen.values()].slice(0, max);
}

export function normalizeProfile(x: unknown): Profile | null {
  const p = rec(x);
  const tone = TONES.find((t) => t.id === p.tone)?.id;
  const out = { name: text(p.name, LIMITS.name), aspiration: text(p.aspiration, LIMITS.aspiration), belief: text(p.belief, LIMITS.belief) };
  return tone && out.name && out.aspiration && out.belief ? { ...out, tone } : null;
}

export function normalizeScript(x: unknown): Script | null {
  const s = rec(x);
  const themes = uniqueThemes(s.themes, 4);
  const raw = list(s.segments).map(rec);
  const segments: Segment[] = [];
  for (const { kind } of SEGMENTS) {
    const lines = list(raw.find((r) => r.kind === kind)?.lines).map(rec)
      .map((l) => ({
        say: text(l.say, 400),
        pause: Math.min(20, Math.max(0, Math.round(Number(l.pause) || 0))),
      }))
      .filter((l) => l.say)
      .slice(0, 8);
    if (!lines.length) return null; // a script missing a segment is not a session
    segments.push({ kind, lines });
  }
  return themes.length ? { themes, segments } : null;
}

export function normalizeSession(x: unknown): Session | null {
  const s = rec(x);
  const profile = normalizeProfile(s.profile);
  const script = normalizeScript(s);
  const source = (['live', 'shared', 'fallback', 'mock'] as const).find((v) => v === s.source);
  return profile && script && source ? { ...script, profile, source, avoided: uniqueThemes(s.avoided, 20) } : null;
}

export const HISTORY_MAX = 5;
export function normalizeHistory(x: unknown): HistoryEntry[] {
  return list(x).map(rec)
    .map((h) => ({ themes: uniqueThemes(h.themes, 4), opening: text(h.opening, 120) }))
    .filter((h) => h.themes.length)
    .slice(-HISTORY_MAX);
}

export const historyEntry = (s: Script): HistoryEntry => ({
  themes: s.themes, opening: text(s.segments[0].lines[0].say, 120),
});
export const priorThemes = (h: HistoryEntry[]) => uniqueThemes(h.flatMap((e) => e.themes), 20);

/** Pull the JSON object out of a model reply that may be fenced or prefaced. */
export function parseJson(raw: string): unknown {
  const a = raw.indexOf('{');
  const b = raw.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { return JSON.parse(raw.slice(a, b + 1)); } catch { return null; }
}

export function stats(s: Session) {
  const lines = s.segments.flatMap((g) => g.lines);
  const words = lines.reduce((n, l) => n + l.say.split(' ').length, 0);
  const pauses = lines.filter((l) => l.pause > 0);
  const silence = pauses.reduce((n, l) => n + l.pause, 0);
  const keys = new Set((s.profile.aspiration.toLowerCase().match(/[\p{L}\p{N}]{5,}/gu) ?? []));
  return {
    minutes: Math.max(1, Math.round((words / 110 + silence / 60))),
    averagePause: pauses.length ? Math.round(silence / pauses.length) : 0,
    echoes: lines.filter((l) => (l.say.toLowerCase().match(/[\p{L}\p{N}]{5,}/gu) ?? []).some((w) => keys.has(w))).length,
  };
}
