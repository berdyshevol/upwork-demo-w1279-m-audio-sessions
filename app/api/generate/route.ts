import { KEY_HINT } from '@/lib/byok';
import { combinedPrompt } from '@/lib/prompts';
import { normalizeHistory, normalizeProfile } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 200;

const GIVE_UP_AFTER = 175_000;
const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Lets the page say up front which path a keyless visitor will get. */
export function GET() {
  return Response.json({ shared: Boolean(process.env.DEMO_LLM_URL) });
}

/** Keyless path. Takes a profile, not a prompt, so this is not an open relay to the shared model. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const profile = normalizeProfile(body?.profile);
  if (!profile) return fail(400, 'Fill in every field to generate a session.');

  const base = process.env.DEMO_LLM_URL;
  if (!base) return fail(503, KEY_HINT);

  const deadline = Date.now() + GIVE_UP_AFTER;
  try {
    const created = await fetch(base, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: combinedPrompt(profile, normalizeHistory(body.history)), profile: 'simple' }),
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(20_000)]),
    });
    if (created.status === 429) return fail(429, 'The shared model is busy. Wait a minute and try again, or add your own key in Settings.');
    if (!created.ok) throw new Error(`create ${created.status}`);
    const { id } = await created.json();
    if (id == null) throw new Error('no job id');

    while (Date.now() < deadline && !req.signal.aborted) {
      await new Promise((r) => setTimeout(r, 2000));
      const job = await fetch(`${base}/${encodeURIComponent(id)}`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null); // one dropped poll is not a failed job
      if (!job || job.status === 'running') continue;
      if (job.status === 'done' && job.response) return Response.json({ text: String(job.response) });
      throw new Error(`job ${job.status}`);
    }
    return fail(504, 'The shared model took longer than three minutes. Try again, or add your own key in Settings.');
  } catch (error) {
    console.error('shared model failed:', error instanceof Error ? error.message : 'unknown');
    return fail(502, 'The shared model could not answer. Try again, or add your own key in Settings.');
  }
}
