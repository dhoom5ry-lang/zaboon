import Link from '@/components/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { cardInclude } from '@/lib/catalog';
import { LIVE } from '@/lib/orders';
import { getT } from '@/lib/i18n';
import { Empty, Grid, PageTitle, ProductCard, StoreLogo } from '@/components/ui';
export default async function Fav() {
  const u = await requireUser('/account/favorites'); const { t } = await getT();
  const [fs, st] = await Promise.all([db.favorite.findMany({ where: { userId: u.id, product: LIVE }, orderBy: { createdAt: 'desc' }, include: { product: { include: cardInclude } } }), db.follow.findMany({ where: { userId: u.id, store: { status: 'APPROVED' } }, include: { store: true } })]);
  return <><PageTitle title={t('المفضلة', 'Favourites')} sub={t('نشعرك عندما ينخفض سعر منتج حفظته هنا.', 'We notify you when a saved product drops in price.')} />{fs.length ? <Grid className="lg:!grid-cols-3">{fs.map((f) => <ProductCard key={f.productId} p={f.product} fav />)}</Grid> : <Empty icon="Heart" title={t('لم تحفظ شيئًا بعد', 'Nothing saved yet')} text={t('اضغط القلب على أي منتج ليظهر هنا.', 'Tap the heart on any product.')}><Link href="/explore" className="btn-primary">{t('استكشف المنتجات', 'Explore products')}</Link></Empty>}{st.length > 0 && <><h2 className="mt-10 mb-4 text-lg">{t('متاجر تتابعها', 'Stores you follow')}</h2><div className="flex flex-wrap gap-3">{st.map((f) => <Link key={f.storeId} href={`/${f.store.slug}`} className="card flex items-center gap-3 p-3 pe-5"><StoreLogo s={f.store} size={42} />{f.store.name}</Link>)}</div></>}</>;
}
