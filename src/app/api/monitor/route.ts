import { json, sameOrigin } from '@/lib/api';
import { clientIp, rateLimit } from '@/lib/auth';
import { recordBrowserError } from '@/lib/monitor';

/** يستقبل أخطاء متصفحات الزوار من الموقع نفسه فقط، بحد 10 في الساعة لكل زائر */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'forbidden' }, 403);
  if (!(await rateLimit(`monitor:${await clientIp()}`, 10, 3600))) return json({ ok: false }, 429);
  const raw = await req.text();
  if (raw.length > 8000) return json({ error: 'too large' }, 413);
  let b: Record<string, unknown> | null; try { b = JSON.parse(raw); } catch { b = null; }
  const s = (k: string) => (typeof b?.[k] === 'string' ? (b[k] as string) : '');
  if (!s('message')) return json({ error: 'invalid' }, 400);
  await recordBrowserError({ message: s('message'), stack: s('stack'), path: s('path'), agent: req.headers.get('user-agent') ?? '' });
  return json({ ok: true });
}
