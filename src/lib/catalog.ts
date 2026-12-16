import 'server-only';
import { db } from './db';
import { LIVE } from './orders';
import { currentPrice, normalize } from './format';
import { getUser, visitorId } from './auth';
import type { Prisma } from '@/generated/prisma/client';

export const cardInclude = {
  store: { select: { id: true, name: true, slug: true, accent: true, logoFileId: true, verifiedAt: true } },
  category: { select: { id: true, slug: true, nameAr: true, nameEn: true, icon: true, cover: true } },
  images: { orderBy: { position: 'asc' as const }, take: 1, select: { fileId: true } },
} satisfies Prisma.ProductInclude;
export type CardProduct = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

export const list = (where: Prisma.ProductWhereInput, orderBy: Prisma.ProductOrderByWithRelationInput | Prisma.ProductOrderByWithRelationInput[], take: number) =>
  db.product.findMany({ where: { AND: [LIVE, where] }, orderBy, take, include: cardInclude });

export async function byIds(ids: string[]) {
  const rows = await db.product.findMany({ where: { AND: [LIVE, { id: { in: ids } }] }, include: cardInclude });
  return ids.map((id) => rows.find((r) => r.id === id)).filter((r): r is CardProduct => !!r);
}
export const onSale = (now = new Date()): Prisma.ProductWhereInput => ({
  salePrice: { not: null }, AND: [{ OR: [{ saleStartsAt: null }, { saleStartsAt: { lte: now } }] }, { OR: [{ saleEndsAt: null }, { saleEndsAt: { gt: now } }] }],
});

/** تطابق كل الكلمات أولًا، ثم التشابه التقريبي لتحمّل الأخطاء الإملائية */
export async function searchIds(q: string, limit = 400): Promise<{ ids: string[]; fuzzy: boolean }> {
  const n = normalize(q).slice(0, 80);
  if (!n) return { ids: [], fuzzy: false };
  const words = n.split(' ').map((w) => (w.length > 4 && w.startsWith('ال') ? w.slice(2) : w));
  const likes = words.map((w) => `%${w.replace(/[%_\\]/g, '')}%`);
  const exact = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id" FROM "Product" p WHERE p."status"='APPROVED' AND p."searchText" LIKE ALL(${likes})
    ORDER BY word_similarity(${n}, p."searchText") DESC, p."salesCount" DESC LIMIT ${limit}`;
  if (exact.length) return { ids: exact.map((r) => r.id), fuzzy: false };
  const near = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id" FROM "Product" p WHERE p."status"='APPROVED' AND word_similarity(${n}, p."searchText") >= 0.4
    ORDER BY word_similarity(${n}, p."searchText") DESC LIMIT 60`;
  return { ids: near.map((r) => r.id), fuzzy: true };
}

export type Filters = { q?: string; category?: string; min?: string; max?: string; rating?: string; type?: string; store?: string; free?: string; sale?: string; audience?: string; pick?: string; sort?: string; page?: string };
export const PER_PAGE = 24;
export async function explore(f: Filters) {
  const and: Prisma.ProductWhereInput[] = [LIVE];
  let order: string[] | null = null, fuzzy = false;
  if (f.q?.trim()) { const r = await searchIds(f.q); order = r.ids; fuzzy = r.fuzzy; and.push({ id: { in: r.ids } }); }
  if (f.category) and.push({ category: { OR: [{ slug: f.category }, { parent: { slug: f.category } }] } });
  if (f.store) and.push({ store: { slug: f.store } });
  if (f.type) and.push({ fileTypes: { has: f.type } });
  if (f.audience) and.push({ audiences: { has: f.audience } });
  if (f.pick) and.push({ editorsPick: true });
  if (f.rating && Number(f.rating)) and.push({ ratingAvg: { gte: Number(f.rating) } });
  if (f.sale) and.push(onSale());
  const rows = await db.product.findMany({ where: { AND: and }, take: 3000, select: { id: true, price: true, salePrice: true, saleStartsAt: true, saleEndsAt: true, salesCount: true, ratingAvg: true, ratingCount: true, publishedAt: true, createdAt: true } });
  const min = f.min ? Number(f.min) * 100 : null, max = f.max ? Number(f.max) * 100 : null;
  let m = rows.map((r) => ({ ...r, now: currentPrice(r).price })).filter((r) => (!f.free || r.now === 0) && (min == null || !(min > 0) || r.now >= min) && (max == null || Number.isNaN(max) || r.now <= max));
  const t = (r: { publishedAt: Date | null; createdAt: Date }) => (r.publishedAt ?? r.createdAt).getTime();
  const sort = f.sort || (order ? 'relevance' : 'best');
  m = m.sort((a, b) =>
    sort === 'relevance' && order ? order.indexOf(a.id) - order.indexOf(b.id)
      : sort === 'new' ? t(b) - t(a) : sort === 'rating' ? b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount
        : sort === 'cheap' ? a.now - b.now : sort === 'expensive' ? b.now - a.now : b.salesCount - a.salesCount || t(b) - t(a));
  const page = Math.max(1, Math.min(Number(f.page) || 1, Math.ceil(m.length / PER_PAGE) || 1));
  return { total: m.length, page, pages: Math.ceil(m.length / PER_PAGE), fuzzy: fuzzy && m.length > 0, items: await byIds(m.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((r) => r.id)) };
}

export async function trending(take: number) {
  const since = new Date(Date.now() - 14 * 864e5);
  const r = await db.$queryRaw<{ id: string }[]>`
    SELECT p."id" FROM "Product" p
    LEFT JOIN (SELECT "productId", count(*)::int v FROM "ProductView" WHERE "createdAt" >= ${since} GROUP BY 1) a ON a."productId"=p."id"
    LEFT JOIN (SELECT i."productId", count(*)::int s FROM "OrderItem" i JOIN "Order" o ON o."id"=i."orderId" WHERE o."paidAt" >= ${since} AND i."refundedAt" IS NULL GROUP BY 1) b ON b."productId"=p."id"
    WHERE p."status"='APPROVED' AND coalesce(a.v,0)+coalesce(b.s,0) > 0
    ORDER BY coalesce(a.v,0)+coalesce(b.s,0)*5 DESC LIMIT ${take}`;
  return byIds(r.map((x) => x.id));
}

/** يرجع فارغًا إن لم تكن هناك إشارات كافية. لا نعرض منتجات عشوائية على أنها توصيات. */
export async function recommended(take: number) {
  const [u, v] = [await getUser(), await visitorId()];
  const [views, favs, owned] = await Promise.all([
    db.productView.findMany({ where: { OR: [{ visitor: v }, ...(u ? [{ userId: u.id }] : [])] }, orderBy: { createdAt: 'desc' }, take: 60, select: { productId: true, product: { select: { categoryId: true, storeId: true } } } }),
    u ? db.favorite.findMany({ where: { userId: u.id }, select: { productId: true, product: { select: { categoryId: true, storeId: true } } } }) : [],
    u ? db.entitlement.findMany({ where: { userId: u.id }, select: { productId: true, product: { select: { categoryId: true, storeId: true } } } }) : [],
  ]);
  const w = new Map<string, number>();
  const add = (k: string, n: number) => w.set(k, (w.get(k) ?? 0) + n);
  for (const x of views) { add(x.product.categoryId, 1); add(x.product.storeId, 0.3); }
  for (const x of favs) { add(x.product.categoryId, 3); add(x.product.storeId, 1); }
  for (const x of owned) { add(x.product.categoryId, 4); add(x.product.storeId, 1.5); }
  if (!w.size) return [];
  const skip = [...owned.map((x) => x.productId), ...views.slice(0, 3).map((x) => x.productId)];
  const pool = await db.product.findMany({ where: { AND: [LIVE, { id: { notIn: skip } }, { OR: [{ categoryId: { in: [...w.keys()] } }, { storeId: { in: [...w.keys()] } }] }] }, include: cardInclude, take: 200 });
  const score = (p: CardProduct) => (w.get(p.categoryId) ?? 0) * 2 + (w.get(p.storeId) ?? 0) + p.ratingAvg / 2 + Math.log1p(p.salesCount);
  return pool.sort((a, b) => score(b) - score(a)).slice(0, take);
}

export async function similar(p: { id: string; categoryId: string; title: string; audiences: string[] }, take: number) {
  const pool = await db.product.findMany({ where: { AND: [LIVE, { id: { not: p.id } }, { OR: [{ categoryId: p.categoryId }, { audiences: { hasSome: p.audiences } }] }] }, include: cardInclude, take: 100 });
  const score = (x: CardProduct) => (x.categoryId === p.categoryId ? 10 : 0) + x.audiences.filter((a) => p.audiences.includes(a)).length * 2 + x.ratingAvg;
  return pool.sort((a, b) => score(b) - score(a)).slice(0, take);
}
export async function favoriteIds() {
  const u = await getUser();
  return new Set(u ? (await db.favorite.findMany({ where: { userId: u.id }, select: { productId: true } })).map((f) => f.productId) : []);
}
export async function storeStats(storeId: string) {
  const [products, r, followers] = await Promise.all([
    db.product.aggregate({ where: { storeId, status: 'APPROVED' }, _count: true, _sum: { salesCount: true } }),
    db.review.aggregate({ where: { hidden: false, product: { storeId } }, _avg: { rating: true }, _count: true }),
    db.follow.count({ where: { storeId } }),
  ]);
  return { products: products._count, sales: products._sum.salesCount ?? 0, rating: r._avg.rating ?? 0, reviews: r._count, followers };
}
export const searchTextOf = (p: { title: string; titleEn?: string | null; summary: string; software: string[]; fileTypes: string[] }, store: string, cat: { nameAr: string; nameEn: string }) =>
  normalize([p.title, p.titleEn, store, cat.nameAr, cat.nameEn, p.summary, ...p.software, ...p.fileTypes].filter(Boolean).join(' '));
export async function logSearch(term: string, results: number) {
  const n = normalize(term).slice(0, 80);
  if (n.length < 2) return;
  const visitor = await visitorId();
  const recent = await db.searchLog.findFirst({ where: { visitor, normalized: n, createdAt: { gte: new Date(Date.now() - 600e3) } } });
  if (!recent) await db.searchLog.create({ data: { term: term.trim().slice(0, 80), normalized: n, visitor, results } });
}

/** عمليات البحث الشائعة: كلمات بحث عنها ثلاثة زوار مختلفين على الأقل وأعطت نتائج */
export async function popularSearches(take = 6) {
  const r = await db.$queryRaw<{ term: string }[]>`
    SELECT min("term") term FROM "SearchLog" WHERE "createdAt" > now() - interval '30 days' AND "results" > 0
    GROUP BY "normalized" HAVING count(DISTINCT "visitor") >= 3 ORDER BY count(*) DESC LIMIT ${take}`;
  return r.map((x) => x.term);
}
