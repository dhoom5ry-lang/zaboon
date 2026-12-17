import Link from '@/components/link';
import { BadgeCheck } from 'lucide-react';
import { db } from '@/lib/db';
import { storeStats } from '@/lib/catalog';
import { productsLabel, salesLabel } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { Empty, PageTitle, Stars, StoreLogo, Tag } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('المتاجر', 'Stores') }; }
export default async function Stores() {
  const { t, locale: l } = await getT();
  const ss = await db.store.findMany({ where: { status: 'APPROVED' }, include: { plan: true }, take: 120, orderBy: { approvedAt: 'asc' } });
  const rows = (await Promise.all(ss.map(async (s) => ({ s, promo: !!s.plan?.promoted && !!s.planExpiresAt && s.planExpiresAt > new Date(), st: await storeStats(s.id) })))).sort((a, b) => Number(b.promo) - Number(a.promo) || b.st.sales - a.st.sales);
  return <div className="wrap pt-8"><PageTitle title={t('المتاجر', 'Stores')} sub={t('صنّاع راجعناهم ووافقنا على متاجرهم.', 'Makers whose stores we have reviewed.')} />{rows.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map(({ s, st, promo }) => <Link key={s.id} href={`/${s.slug}`} className="card flex gap-4 p-5 transition hover:border-primary/50"><StoreLogo s={s} size={60} /><div className="min-w-0"><h2 className="flex flex-wrap items-center gap-1.5 text-base">{s.name}{s.verifiedAt && <BadgeCheck size={17} className="text-primary" />}{promo && <Tag>{t('ظهور ترويجي', 'Promoted')}</Tag>}</h2><p className="mt-1 line-clamp-2 text-sm text-muted">{s.description}</p><div className="num mt-2 flex flex-wrap gap-x-3 text-[13px] text-muted">{st.reviews > 0 && <Stars value={st.rating} n={st.reviews} />}<span>{productsLabel(st.products, l)}</span><span>{salesLabel(st.sales, l)}</span></div></div></Link>)}</div> : <Empty icon="Store" title={t('لا متاجر بعد', 'No stores yet')}><Link href="/sell" className="btn-primary">{t('كن أول بائع', 'Be the first seller')}</Link></Empty>}</div>;
}
