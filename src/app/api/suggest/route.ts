import { byIds, popularSearches, searchIds } from '@/lib/catalog';
import { db } from '@/lib/db';
import { currentPrice, normalize } from '@/lib/format';
import { clientIp, rateLimit, visitorId } from '@/lib/auth';
import { json } from '@/lib/api';

export async function GET(req: Request) {
  if (!(await rateLimit(`suggest:${await clientIp()}`, 120, 60))) return json({}, 429);
  const q = (new URL(req.url).searchParams.get('q') ?? '').slice(0, 80);
  const n = normalize(q);
  if (n.length < 2) {
    const mine = await db.searchLog.findMany({ where: { visitor: await visitorId() }, distinct: ['normalized'], orderBy: { createdAt: 'desc' }, take: 6, select: { term: true } });
    return json({ recent: mine.map((m) => m.term), popular: await popularSearches() });
  }
  const { ids, fuzzy } = await searchIds(q, 6);
  const [products, stores, cats] = await Promise.all([
    byIds(ids.slice(0, 6)),
    db.store.findMany({ where: { status: 'APPROVED', name: { contains: q.trim(), mode: 'insensitive' } }, take: 3, select: { name: true, slug: true } }),
    db.category.findMany({ where: { active: true }, select: { nameAr: true, nameEn: true, slug: true } }),
  ]);
  return json({
    fuzzy, stores, categories: cats.filter((c) => normalize(c.nameAr).includes(n) || c.nameEn.toLowerCase().includes(n)).slice(0, 3),
    products: products.map((p) => ({ title: p.title, titleEn: p.titleEn, slug: p.slug, price: currentPrice(p).price, cover: p.category.cover, icon: p.category.icon })),
  });
}
