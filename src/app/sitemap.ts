import type { MetadataRoute } from 'next';
import { db } from '@/lib/db';
import { LIVE } from '@/lib/orders';
import { env } from '@/lib/env';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [p, s, c, g] = await Promise.all([db.product.findMany({ where: { AND: [LIVE, { isDemo: false }] }, select: { slug: true, updatedAt: true }, take: 20000 }), db.store.findMany({ where: { status: 'APPROVED', isDemo: false }, select: { slug: true } }), db.category.findMany({ where: { active: true }, select: { slug: true } }), db.page.findMany({ select: { slug: true } })]);
  const u = (path: string) => env.appUrl + path;
  return [{ url: u('/') }, { url: u('/market') }, { url: u('/explore') }, { url: u('/stores') }, { url: u('/sell') }, ...c.map((x) => ({ url: u(`/explore?category=${x.slug}`) })), ...g.map((x) => ({ url: u(`/page/${x.slug}`) })), ...s.map((x) => ({ url: u(`/store/${encodeURIComponent(x.slug)}`) })), ...p.map((x) => ({ url: u(`/product/${encodeURIComponent(x.slug)}`), lastModified: x.updatedAt }))];
}
