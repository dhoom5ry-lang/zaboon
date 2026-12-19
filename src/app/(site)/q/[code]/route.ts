import { db } from '@/lib/db';

/** وجهة رمز QR. ينقل إلى صفحة المنتج حتى لو تغيّر رابطها، ويحسب الزيارة من الرمز */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const p = /^[a-z0-9]{10}$/i.test(code) ? await db.product.findFirst({ where: { id: { endsWith: code }, status: { not: 'DELETED' } }, orderBy: { createdAt: 'asc' }, select: { slug: true } }) : null;
  return new Response(null, { status: 302, headers: { Location: p ? `/product/${encodeURIComponent(p.slug)}?utm_source=qr` : '/market', 'Cache-Control': 'no-store' } });
}
