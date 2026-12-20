import { readHistory, writeHistory } from '@/lib/history-cookie';
import { normalizeHistory } from '@/lib/session';

export async function POST(req: Request) {
  const entry = normalizeHistory([await req.json().catch(() => null)]);
  if (!entry.length) return Response.json({ error: 'Nothing to record.' }, { status: 400 });
  return Response.json({ history: await writeHistory([...(await readHistory()), ...entry]) });
}

export async function DELETE() {
  return Response.json({ history: await writeHistory([]) });
}
