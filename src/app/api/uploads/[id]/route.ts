import { db } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { json, sameOrigin } from '@/lib/api';
import { completeUpload, putPart } from '@/lib/storage';

type Ctx = { params: Promise<{ id: string }> };
async function own(ctx: Ctx) {
  const u = await getUser();
  return u ? db.storedFile.findFirst({ where: { id: (await ctx.params).id, ownerId: u.id } }) : null;
}
/** الاستكمال: يسأل المتصفح عن الأجزاء الواصلة ثم يكمل الباقي فقط */
export async function GET(_: Request, ctx: Ctx) {
  const f = await own(ctx);
  if (!f) return json({ error: 'missing' }, 404);
  const parts = await db.filePart.findMany({ where: { fileId: f.id }, select: { index: true } });
  return json({ id: f.id, partSize: f.partSize, status: f.status, received: parts.map((p) => p.index) });
}
export async function PUT(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: 'origin' }, 403);
  const f = await own(ctx);
  if (!f || f.status !== 'UPLOADING') return json({ error: 'missing' }, 404);
  if (Number(req.headers.get('content-length') ?? 0) > f.partSize) return json({ error: 'size' }, 413);
  const ok = await putPart(f, Number(new URL(req.url).searchParams.get('part')), Buffer.from(await req.arrayBuffer()));
  return ok ? json({ ok: true }) : json({ error: 'part' }, 400);
}
export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: 'origin' }, 403);
  const f = await own(ctx);
  if (!f || f.status === 'REJECTED') return json({ error: 'missing' }, 404);
  const r = await completeUpload(f);
  return r.ok ? json({ ok: true, id: f.id }) : json({ error: r.reason }, 422);
}
