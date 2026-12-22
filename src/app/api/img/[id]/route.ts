import sharp from 'sharp';
import { db } from '@/lib/db';
import { PURPOSES, readAll, type Purpose } from '@/lib/storage';

const WIDTHS = [160, 400, 800, 1200, 1600];
/** غلاف المتجر وبنرات الموقع تُعرض بعرض الشاشة كاملًا، فتُقدَّم حتى دقة 4K وبجودة شبه أصلية */
const WIDE = [...WIDTHS, 2400, 3840];
const mark = (w: number, h: number) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><pattern id="p" width="260" height="170" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)"><text x="10" y="90" font-family="sans-serif" font-weight="700" font-size="30" letter-spacing="6" fill="#fff" fill-opacity=".34" stroke="#172B59" stroke-opacity=".16">ZABOON</text></pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`);

/** صور عامة فقط. يعاد ترميزها دائمًا، وصور المعاينة الكبيرة تُختم بعلامة مائية. لا يصل هذا المسار إلى ملفات المنتجات. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const f = await db.storedFile.findFirst({ where: { id: (await ctx.params).id, status: 'READY' }, include: { productImage: { include: { product: true } } } });
  if (!f || !PURPOSES[f.purpose as Purpose]?.public) return new Response('Not found', { status: 404 });
  const query = new URL(req.url).searchParams, best = f.purpose === 'STORE_IMAGE' || f.purpose === 'SITE_IMAGE';
  const square = Number(query.get('s')) || 0; // مربع مقصوص من الوسط: الشعار العريض كان يصغر ارتفاعه عن خانته فيظهر مغبّشًا
  const asked = square || Number(query.get('w')) || 800, sizes = best ? WIDE : WIDTHS;
  const width = sizes.find((w) => w >= asked) ?? sizes[sizes.length - 1];
  const src = sharp(await readAll(f), { limitInputPixels: 60e6 }).rotate();
  let img = square ? src.resize({ width, height: width, fit: 'cover', withoutEnlargement: true }) : src.resize({ width, withoutEnlargement: true });
  if (width >= 800 && f.productImage.some((i) => i.product.watermark)) {
    const { data, info } = await img.toBuffer({ resolveWithObject: true });
    img = sharp(data).composite([{ input: mark(info.width, info.height) }]);
  }
  const out = await img.webp(best ? { quality: 95, smartSubsample: true } : { quality: 80 }).toBuffer();
  return new Response(new Uint8Array(out), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' } });
}
