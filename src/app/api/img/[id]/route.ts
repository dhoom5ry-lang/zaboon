import sharp from 'sharp';
import { db } from '@/lib/db';
import { PURPOSES, readAll, type Purpose } from '@/lib/storage';

const WIDTHS = [160, 320, 480, 800, 1200, 1600, 2400];
const mark = (w: number, h: number) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><pattern id="p" width="260" height="170" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)"><text x="10" y="90" font-family="sans-serif" font-weight="700" font-size="30" letter-spacing="6" fill="#fff" fill-opacity=".34" stroke="#172B59" stroke-opacity=".16">ZABOON</text></pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`);

/** صور عامة فقط. يعاد ترميزها دائمًا، وصور المعاينة الكبيرة تُختم بعلامة مائية. لا يصل هذا المسار إلى ملفات المنتجات. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const f = await db.storedFile.findFirst({ where: { id: (await ctx.params).id, status: 'READY' }, include: { productImage: { include: { product: true } } } });
  if (!f || !PURPOSES[f.purpose as Purpose]?.public) return new Response('Not found', { status: 404 });
  const asked = Number(new URL(req.url).searchParams.get('w')) || 800;
  // ضعف العرض المطلوب لشاشات الجوال والآيباد الحادة، حتى لا تبان الصور مغبشة
  const width = WIDTHS.find((w) => w >= asked * 2) ?? 2400;
  let img = sharp(await readAll(f), { limitInputPixels: 60e6 }).rotate().resize({ width, withoutEnlargement: true });
  if (width >= 800 && f.productImage.some((i) => i.product.watermark)) {
    const { data, info } = await img.toBuffer({ resolveWithObject: true });
    img = sharp(data).composite([{ input: mark(info.width, info.height) }]);
  }
  const out = await img.webp({ quality: 90, smartSubsample: true, effort: 5 }).toBuffer();
  return new Response(new Uint8Array(out), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
