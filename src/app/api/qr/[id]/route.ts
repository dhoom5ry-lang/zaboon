import sharp from 'sharp';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { json } from '@/lib/api';
import { getUser } from '@/lib/auth';
import { QR_COLORS, qrCode, qrSvg } from '@/lib/qr';

/** رمز QR لمنتج البائع: SVG للمعاينة، وPNG بدقة 1800 للنشر والطباعة */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await getUser();
  if (!u?.store) return json({ error: 'login' }, 401);
  const p = await db.product.findFirst({ where: { id: (await ctx.params).id, storeId: u.store.id, status: { not: 'DELETED' } }, select: { id: true } });
  if (!p) return json({ error: 'not found' }, 404);
  const q = new URL(req.url).searchParams, color = QR_COLORS.find((c) => c.slice(1) === q.get('color')) ?? QR_COLORS[0];
  const svg = qrSvg(`${env.appUrl}/q/${qrCode(p.id)}`, color), headers = { 'Cache-Control': 'private, max-age=86400' };
  if (q.get('type') !== 'png') return new Response(svg, { headers: { ...headers, 'Content-Type': 'image/svg+xml' } });
  const png = await sharp(Buffer.from(svg), { density: 300 }).resize(1800, 1800).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { ...headers, 'Content-Type': 'image/png', 'Content-Disposition': `attachment; filename="zaboon-qr-${qrCode(p.id)}.png"` } });
}
