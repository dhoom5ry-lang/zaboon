import { db } from '@/lib/db';
import { can, getUser } from '@/lib/auth';
import { readToken } from '@/lib/crypto';
import { disposition, presign, readFile } from '@/lib/storage';

/** الرابط موقّع، ينتهي خلال 5 دقائق، ومرتبط بحساب المشتري نفسه */
export async function GET(_: Request, ctx: { params: Promise<{ token: string }> }) {
  const d = readToken<{ f: string; u: string; e?: string }>('download', (await ctx.params).token);
  if (!d) return new Response('انتهت صلاحية رابط التحميل. افتح مكتبتك واطلب رابطًا جديدًا.', { status: 410, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const u = await getUser();
  if (!u || u.id !== d.u) return new Response('Forbidden', { status: 403 });
  // يُعاد التحقق من الحق عند كل طلب: الاسترداد يوقف حتى الروابط التي لم تنته. ومن دون حق شراء، الرابط لمراجعي المنتجات فقط.
  const allowed = d.e ? await db.entitlement.count({ where: { id: d.e, userId: u.id, revokedAt: null } }) : can(u.role, 'products');
  if (!allowed) return new Response('Forbidden', { status: 403 });
  const f = await db.storedFile.findFirst({ where: { id: d.f, status: 'READY' } });
  if (!f) return new Response('Not found', { status: 404 });
  if (f.driver === 's3') return new Response(null, { status: 302, headers: { Location: await presign(f, 60), 'Cache-Control': 'no-store' } });
  const it = readFile(f);
  const body = new ReadableStream<Uint8Array>({
    async pull(c) { try { const { value, done } = await it.next(); if (done) c.close(); else c.enqueue(value); } catch (e) { c.error(e); } },
  });
  return new Response(body, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(f.size), 'Content-Disposition': disposition(f.name), 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
