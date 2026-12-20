'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Originality, Outline, Script } from '@/components/session-view';
import { SettingsForm } from '@/components/settings-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/field';
import { KEY_HINT, parseByok, PROVIDERS, readRaw, subscribe } from '@/lib/byok';
import { generateSession } from '@/lib/generate';
import {
  HISTORY_MAX, historyEntry, LIMITS, normalizeProfile, SEGMENTS, stats, TONES,
  type HistoryEntry, type Profile, type Session,
} from '@/lib/session';
import { encodeSession, MAX_ENCODED } from '@/lib/share';

interface Props { initialSession: Session | null; initialHistory: HistoryEntry[]; badLink: boolean }

const asText = (s: Session) =>
  s.segments.map((g, i) => [
    SEGMENTS[i].label.toUpperCase(),
    ...g.lines.map((l) => (l.pause ? `${l.say}\n[pause ${l.pause} s]` : l.say)),
  ].join('\n')).join('\n\n');

export function Studio({ initialSession, initialHistory, badLink }: Props) {
  // undefined until hydrated, then the raw saved blob or null
  const raw = useSyncExternalStore<string | null | undefined>(subscribe, readRaw, () => undefined);
  const ready = raw !== undefined;
  const byok = parseByok(raw ?? null);

  const [shared, setShared] = useState<boolean | null>(null);
  const [session, setSession] = useState(initialSession);
  const [restored, setRestored] = useState(Boolean(initialSession));
  const [history, setHistory] = useState(initialHistory);
  const [notice, setNotice] = useState(badLink ? 'That share link is incomplete or damaged. Ask for it again, or write a new session here.' : '');
  const [stage, setStage] = useState<string | null>(null);
  const [copied, setCopied] = useState('');
  const [manualCopy, setManualCopy] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const abort = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const busy = stage !== null;

  useEffect(() => {
    fetch('/api/generate').then((r) => r.json()).then((d) => setShared(Boolean(d.shared)), () => setShared(false));
  }, []);
  useEffect(() => { if (settingsOpen) dialog.current?.showModal(); }, [settingsOpen]);
  useEffect(() => { if (busy) progress.current?.scrollIntoView({ block: 'nearest' }); }, [busy]);

  async function run(profile: Profile, past: HistoryEntry[]) {
    if (abort.current) return;
    abort.current = new AbortController();
    setNotice('');
    setCopied('');
    setManualCopy('');
    setStage('Starting');
    const out = await generateSession({ profile, history: past, byok, signal: abort.current.signal, onStage: setStage });
    abort.current = null;

    const entry = historyEntry(out.session);
    setSession(out.session);
    setRestored(false);
    setNotice(out.notice ?? '');
    setHistory([...past, entry].slice(-HISTORY_MAX));
    setStage(null);
    // The address bar always holds the current session, so a reload keeps it.
    const s = encodeSession(out.session);
    window.history.replaceState(null, '', s.length <= MAX_ENCODED ? `/?s=${s}` : '/');
    requestAnimationFrame(() => heading.current?.focus());
    fetch('/api/history', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(entry),
    }).catch(() => {}); // the in-page history still covers this visit
  }

  function another() {
    if (!session) return;
    // A session opened from a friend's link is not in this browser's history yet.
    const entry = historyEntry(session);
    const known = history.some((h) => h.opening === entry.opening);
    void run(session.profile, known ? history : [...history, entry].slice(-HISTORY_MAX));
  }

  async function copy(kind: 'Link' | 'Script') {
    if (!session) return;
    const s = encodeSession(session);
    if (kind === 'Link' && s.length > MAX_ENCODED) {
      setCopied('This session is too long for a link. Copy the script instead.');
      return;
    }
    const value = kind === 'Link' ? `${location.origin}/?s=${s}` : asText(session);
    try {
      await navigator.clipboard.writeText(value);
      setManualCopy('');
      setCopied(`${kind} copied`);
    } catch {
      setCopied('This browser blocked copying. Select the text below instead.');
      setManualCopy(value);
    }
  }

  async function forget() {
    try {
      const res = await fetch('/api/history', { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setHistory([]);
    } catch {
      setNotice('Earlier sessions could not be cleared. Check your connection and try again.');
    }
  }

  const profile = initialSession?.profile;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between py-4">
        <a href="/" className="flex min-h-11 items-center gap-2.5 font-bold">
          <svg viewBox="0 0 28 18" className="h-4 w-7" aria-hidden><path d="M5 13a9 9 0 0 1 18 0z" fill="#f6b73c" /><path d="M1 16.5h26" stroke="#16233b" strokeWidth="2" /></svg>
          Solis Session Studio
        </a>
        <Button variant="outline" disabled={!ready} onClick={() => setSettingsOpen(true)}>Settings</Button>
      </header>

      {settingsOpen && (
        <dialog ref={dialog} aria-labelledby="settings-title" onClose={() => setSettingsOpen(false)}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-paper p-6 text-ink">
          <SettingsForm saved={byok} close={() => dialog.current?.close()} />
        </dialog>
      )}

      <main className="grid items-start gap-8 pt-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-12 lg:pt-8">
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">A guided visualization built from your own words</h1>
          <p className="mt-3 mb-6 text-muted">Four answers become a script to read aloud. Ask for another and it starts somewhere new.</p>

          <Card aria-label="Your profile">
            <form className="space-y-5" onSubmit={(e) => {
              e.preventDefault();
              const p = normalizeProfile(Object.fromEntries(new FormData(e.currentTarget)));
              if (p) void run(p, history);
              else setNotice('Fill in every field to generate a session.');
            }}>
              <div>
                <Label htmlFor="name">Your first name</Label>
                <Input id="name" name="name" required maxLength={LIMITS.name} autoComplete="given-name" defaultValue={profile?.name} />
              </div>
              <div>
                <Label htmlFor="aspiration">What are you moving toward?</Label>
                <Textarea id="aspiration" name="aspiration" required maxLength={LIMITS.aspiration} defaultValue={profile?.aspiration} placeholder="become a confident speaker" />
              </div>
              <div>
                <Label htmlFor="belief">Which belief would you like to loosen?</Label>
                <Textarea id="belief" name="belief" required maxLength={LIMITS.belief} defaultValue={profile?.belief} placeholder="people stop listening when I talk" />
              </div>
              <fieldset>
                <legend className="mb-1.5 text-sm font-semibold">Tone</legend>
                <div className="grid grid-cols-2 gap-2">
                  {TONES.map((t) => (
                    <label key={t.id} className="relative rounded-md border border-[#8595a8] bg-white px-3 py-2.5 has-checked:border-ink has-checked:bg-dawn-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ember">
                      <input type="radio" name="tone" value={t.id} defaultChecked={t.id === (profile?.tone ?? 'warm')} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                      <span className="block text-sm font-semibold">{t.label}</span>
                      <span className="block text-sm leading-snug text-muted">{t.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Button type="submit" variant="sun" className="w-full text-base" disabled={!ready || busy}>Generate session</Button>
              <p className="min-h-10 text-sm text-muted">
                {!ready ? null
                  : byok ? `Writing with ${byok.provider === 'mock' ? 'the mock model' : `${PROVIDERS[byok.provider].label}, ${byok.model}`}.`
                  : shared === null ? null
                  : shared ? 'No key needed: this runs on the author’s shared key and can take a few minutes. Add your own key in Settings for replies in seconds.'
                  : `${KEY_HINT} Without one you get a seeded script.`}
              </p>
            </form>
          </Card>

          <div className="mt-4 text-sm text-muted">
            <p data-testid="history-count">
              {history.length
                ? `The next session will avoid ${history.length} earlier ${history.length === 1 ? 'session' : 'sessions'}, remembered in this browser for 7 days.`
                : 'Themes you have heard are remembered in this browser for 7 days, so they don’t come back.'}
            </p>
            {history.length > 0 && <Button variant="link" disabled={busy} onClick={forget}>Forget earlier sessions</Button>}
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          {busy && (
            <div ref={progress}>
              <Progress stage={stage} slow={!byok && Boolean(shared)} skip={() => abort.current?.abort()} />
            </div>
          )}
          {!busy && notice && (
            <p role="alert" data-testid="notice" className="rounded-lg border-2 border-ember bg-paper px-5 py-4">{notice}</p>
          )}
          {session ? (
            <>
              <div>
                <h2 ref={heading} tabIndex={-1} className="scroll-mt-4 text-2xl font-bold break-words outline-none">{session.profile.name}’s session</h2>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>About {stats(session).minutes} min read aloud</span>
                  {session.source === 'fallback' && <Badge data-testid="fallback-label" className="bg-ember font-semibold text-white">Seeded fallback, not written by AI</Badge>}
                  {session.source === 'shared' && <Badge>Written on the shared model</Badge>}
                  {session.source === 'live' && <Badge>Written live by AI</Badge>}
                  {session.source === 'mock' && <Badge>Mock model</Badge>}
                  {restored && <Badge>Restored from link</Badge>}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button disabled={!ready || busy} onClick={another}>Generate another</Button>
                  <Button variant="outline" disabled={!ready || busy} onClick={() => copy('Link')}>Copy link</Button>
                  <Button variant="outline" disabled={!ready || busy} onClick={() => copy('Script')}>Copy script</Button>
                </div>
                <p role="status" className="mt-2 text-sm">
                  {copied && <span className="font-semibold">{copied}</span>}
                  {copied === 'Link copied' && ' It contains your answers and the script, so share it with people you trust.'}
                </p>
                {manualCopy && <Textarea readOnly rows={4} aria-label="Text to copy" value={manualCopy} onFocus={(e) => e.currentTarget.select()} />}
              </div>
              <div className={busy ? 'space-y-6 opacity-50' : 'space-y-6'}>
                <Script session={session} />
                <Originality session={session} />
              </div>
            </>
          ) : <Outline />}
          <p className="text-sm text-muted">For reflection and focus. Not a substitute for care from a professional.</p>
        </div>
      </main>
    </div>
  );
}

function Progress({ stage, slow, skip }: { stage: string; slow: boolean; skip: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <Card aria-label="Progress">
      <div className="flex justify-between gap-4 font-semibold">
        <p role="status">{stage}</p>
        <p className="tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
      </div>
      <div className="my-3 h-1.5 overflow-hidden rounded-full bg-sky"><div className="sweep h-full w-1/4 rounded-full bg-sun" /></div>
      {slow && <p className="text-sm text-muted">Answering on the author’s shared key, this takes a while. Add your own key in Settings for instant replies.</p>}
      <Button variant="link" onClick={skip}>Skip the wait and use a seeded script</Button>
    </Card>
  );
}
