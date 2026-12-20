import { Studio } from '@/components/studio';
import { readHistory } from '@/lib/history-cookie';
import { decodeSession } from '@/lib/share';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const { s } = await searchParams;
  const shared = typeof s === 'string' ? decodeSession(s) : null;
  return <Studio initialSession={shared} badLink={s !== undefined && !shared} initialHistory={await readHistory()} />;
}
