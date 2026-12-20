import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { SEGMENTS, stats, toneOf, type Session } from '@/lib/session';

/** Each segment sits one step further into morning. */
const BANDS = ['bg-dawn-1 text-white', 'bg-dawn-2 text-white', 'bg-dawn-3 text-ink', 'bg-dawn-4 text-ink'];

function Band({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <section className={cn('px-5 py-7 sm:px-9 sm:py-9', BANDS[index])}>
      <h3 className="mb-4 text-base font-bold">{SEGMENTS[index].label}</h3>
      {children}
    </section>
  );
}

export function Script({ session }: { session: Session }) {
  return (
    <div data-testid="script" className="overflow-hidden rounded-lg">
      {session.segments.map((segment, i) => (
        <Band key={segment.kind} index={i}>
          {segment.lines.map((line, j) => (
            <div key={j}>
              <p className="max-w-[36rem] font-script text-lg leading-relaxed break-words sm:text-xl sm:leading-relaxed">{line.say}</p>
              {line.pause > 0 && (
                <p className="flex flex-wrap items-center gap-x-3 py-3 text-sm">
                  {/* one tick per second of silence */}
                  <span aria-hidden className="flex gap-1.5">
                    {Array.from({ length: line.pause }, (_, k) => <span key={k} className="h-3 w-0.5 bg-current opacity-60" />)}
                  </span>
                  <span>pause {line.pause} s</span>
                </p>
              )}
            </div>
          ))}
        </Band>
      ))}
    </div>
  );
}

/** Before the first session: what the visitor is about to get. */
export function Outline() {
  return (
    <div className="overflow-hidden rounded-lg">
      {SEGMENTS.map((s, i) => (
        <Band key={s.kind} index={i}>
          <p className="max-w-[36rem] font-script text-lg leading-relaxed">{s.purpose}</p>
        </Band>
      ))}
    </div>
  );
}

const Row = ({ term, children }: { term: string; children: React.ReactNode }) => (
  <div>
    <dt className="mb-2 text-sm font-semibold text-muted">{term}</dt>
    <dd>{children}</dd>
  </div>
);

export function Originality({ session }: { session: Session }) {
  const { echoes, averagePause } = stats(session);
  const tone = toneOf(session.profile.tone);
  return (
    <Card data-testid="originality" aria-labelledby="originality-title">
      <h2 id="originality-title" className="mb-5 text-xl font-bold">Originality</h2>
      <dl className="grid gap-6 sm:grid-cols-2">
        <Row term="Themes in this session">
          <ul className="flex flex-wrap gap-2">
            {session.themes.map((t) => <li key={t}><Badge data-testid="theme" className="bg-dawn-4">{t}</Badge></li>)}
          </ul>
        </Row>
        <Row term="Earlier themes it avoided">
          {session.avoided.length ? (
            <ul className="flex flex-wrap gap-2">
              {session.avoided.map((t) => (
                <li key={t}><Badge data-testid="avoided-theme" className="line-through decoration-muted">{t}</Badge></li>
              ))}
            </ul>
          ) : <p className="text-sm">None yet. Generate another and this session’s themes move here.</p>}
        </Row>
        <Row term="Your aspiration">
          <p className="font-script text-lg leading-snug break-words">“{session.profile.aspiration}”</p>
          <p className="mt-1 text-sm">
            {echoes ? `Your words come back in ${echoes} ${echoes === 1 ? 'line' : 'lines'}.` : 'Paraphrased in the script, not quoted.'}
          </p>
        </Row>
        <Row term="Your tone">
          <p className="font-script text-lg leading-snug">{tone.label}</p>
          <p className="mt-1 text-sm">{tone.hint}. Pauses average {averagePause} s.</p>
        </Row>
      </dl>
    </Card>
  );
}
