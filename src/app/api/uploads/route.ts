import { getUser, can, rateLimit } from '@/lib/auth';
import { json, sameOrigin } from '@/lib/api';
import { PURPOSES, startUpload, type Purpose } from '@/lib/storage';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'origin' }, 403);
  const u = await getUser();
  if (!u) return json({ error: 'login' }, 401);
  const b = await req.json().catch(() => null);
  const purpose = b?.purpose as Purpose;
  if (!PURPOSES[purpose] || typeof b.name !== 'string' || typeof b.size !== 'number') return json({ error: 'invalid' }, 400);
  const allowed = purpose === 'SITE_IMAGE' ? can(u.role, 'content') : purpose === 'REVIEW_IMAGE' ? true : purpose === 'STORE_IMAGE' ? u.store?.status !== 'SUSPENDED' : u.store?.status === 'APPROVED';
  if (!allowed) return json({ error: 'forbidden' }, 403);
  if (!(await rateLimit(`upload:${u.id}`, 120, 3600))) return json({ error: 'rate' }, 429);
  const r = await startUpload(u.id, purpose, b.name, b.size);
  if ('error' in r) return json(r, 400);
  return json({ id: r.file!.id, partSize: r.file!.partSize, received: [] });
}
