import { type Byok } from './byok';
import { buildFallback } from './fallback';
import { mockReply } from './mock';
import { scriptPrompt, themesPrompt } from './prompts';
import {
  normalizeScript, parseJson, priorThemes, themeKey, uniqueThemes,
  type HistoryEntry, type Profile, type Script, type Session, type Source,
} from './session';

const TIMEOUT = 90_000;

export interface Outcome { session: Session; notice?: string }
interface Input {
  profile: Profile; history: HistoryEntry[]; byok: Byok | null;
  signal: AbortSignal; onStage: (label: string) => void;
}

/** A failure whose message is already written for the visitor. */
class Explained extends Error {}

/** Profile -> themes -> script. Always resolves with a session; failures become a labeled fallback. */
export async function generateSession(input: Input): Promise<Outcome> {
  const { profile, history, byok, signal } = input;
  const prior = priorThemes(history);
  const finish = (script: Script, source: Source): Session => {
    const now = new Set(script.themes.map(themeKey));
    return { ...script, profile, source, avoided: prior.filter((t) => !now.has(themeKey(t))) };
  };
  try {
    if (byok) return { session: finish(await withKey(input, byok), byok.provider === 'mock' ? 'mock' : 'live') };
    return { session: finish(await viaShared(input), 'shared') };
  } catch (error) {
    const notice = signal.aborted
      ? 'You skipped the wait, so this is a seeded script.'
      : error instanceof Explained ? error.message : 'The model did not answer. Try again in a moment.';
    return { session: finish(buildFallback(profile, history), 'fallback'), notice };
  }
}

async function withKey({ profile, history, signal, onStage }: Input, byok: Byok): Promise<Script> {
  const llm = await import('./llm'); // loaded on first use; keeps the SDKs out of the initial page
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]);
  const call = async (stage: 'themes' | 'script', prompt: string, themes?: string[]) => {
    if (byok.provider === 'mock') {
      if (byok.model === 'mock-fail') throw new Error('mock failure');
      return parseJson(mockReply(stage, profile, history, themes));
    }
    return parseJson(await llm.ask(byok, prompt, bounded));
  };
  try {
    const used = new Set(priorThemes(history).map(themeKey));
    const pick = async () => uniqueThemes((await call('themes', themesPrompt(profile, history)) as { themes?: unknown } | null)?.themes, 3);
    const fresh = (t: string[]) => t.filter((x) => !used.has(themeKey(x)));

    onStage('Choosing themes');
    let themes = fresh(await pick());
    if (themes.length < 2) themes = fresh(await pick()); // repeated itself: ask once more
    if (!themes.length) throw new Explained('The model kept repeating earlier themes. Try again, or pick another model in Settings.');

    onStage('Writing the script');
    const script = normalizeScript({ ...(await call('script', scriptPrompt(profile, history, themes), themes) as object), themes });
    if (!script) throw new Explained('The model replied with something that was not a full script. Try again, or pick another model in Settings.');
    return script;
  } catch (error) {
    throw error instanceof Explained ? error : new Explained(llm.explain(error, byok));
  }
}

async function viaShared({ profile, history, signal, onStage }: Input): Promise<Script> {
  onStage('Choosing themes and writing the script');
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ profile, history }),
    signal,
  });
  const body = await res.json().catch(() => null) as { text?: string; error?: string } | null;
  if (!res.ok || !body?.text) throw new Explained(body?.error ?? 'The shared model did not answer. Add your own key in Settings, or try again.');
  const script = normalizeScript(parseJson(body.text));
  if (!script) throw new Explained('The shared model replied with something that was not a full script. Try again in a moment.');
  return script;
}
