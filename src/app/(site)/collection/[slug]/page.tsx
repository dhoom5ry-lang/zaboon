import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { byIds, favoriteIds } from '@/lib/catalog';
import { getT } from '@/lib/i18n';
import { Grid, PageTitle, ProductCard } from '@/components/ui';
import { ShareButton } from '@/components/client';
type P = { params: Promise<{ slug: string }> };
const get = (slug: string) => db.collection.findFirst({ where: { slug: decodeURIComponent(slug), active: true }, include: { items: { orderBy: { position: 'asc' } } } });
export async function generateMetadata({ params }: P) { const c = await get((await params).slug); const { t } = await getT(); return c ? { title: t(c.titleAr, c.titleEn) } : {}; }
export default async function Collection({ params }: P) {
  const c = await get((await params).slug); if (!c) notFound();
  const { t } = await getT(); const [ps, fav] = [await byIds(c.items.map((i) => i.productId)), await favoriteIds()];
  return <div className="wrap pt-8"><PageTitle title={t(c.titleAr, c.titleEn)} sub={t(c.descriptionAr, c.descriptionEn)}><ShareButton title={t(c.titleAr, c.titleEn)} /></PageTitle><Grid>{ps.map((p) => <ProductCard key={p.id} p={p} fav={fav.has(p.id)} />)}</Grid></div>;
}
