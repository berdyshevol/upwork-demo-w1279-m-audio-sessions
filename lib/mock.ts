import { priorThemes, themeKey, toneOf, type HistoryEntry, type Profile } from './session';

const SETS = [
  ['an empty theatre', 'a warm spotlight', 'velvet curtain'],
  ['a tide pool', 'wet stone steps', 'a gull overhead'],
  ['a night train', 'window reflections', 'a paper ticket'],
  ['a beekeeper\'s field', 'slow smoke', 'open gate'],
];

/** Deterministic stand-in for the two model stages, returned as raw model text. */
export function mockReply(stage: 'themes' | 'script', p: Profile, h: HistoryEntry[], themes: string[] = []): string {
  if (stage === 'themes') {
    const used = new Set(priorThemes(h).map(themeKey));
    const pick = SETS.find((s) => !s.some((t) => used.has(themeKey(t)))) ?? SETS[h.length % SETS.length];
    return '```json\n' + JSON.stringify({ themes: pick }) + '\n```';
  }
  const pause = Math.round(5 * toneOf(p.tone).pace);
  const seg = (kind: string, ...says: string[]) => ({ kind, lines: says.map((say) => ({ say, pause })) });
  return JSON.stringify({
    themes,
    segments: [
      seg('grounding', `${p.name}, notice ${themes[0]} before you notice anything else.`, 'Let one breath go all the way out.'),
      seg('visualization', `You are here to ${p.aspiration}, and ${themes[1]} is already in view.`, `Nothing hurries you past ${themes[2]}.`),
      seg('affirmation', `The old sentence, “${p.belief}”, can sit in the back row.`, 'I can be heard at my own pace.'),
      seg('integration', 'Tomorrow, say your first sentence slower than feels natural.', 'Open your eyes when the room feels ready.'),
    ],
  });
}
