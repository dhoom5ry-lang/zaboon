import Link from '@/components/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { date, sar } from '@/lib/format';
import { Empty, PageTitle, Status } from '@/components/ui';
export default async function Orders() {
  const u = await requireUser('/account/orders'); const { t, locale: l } = await getT();
  const os = await db.order.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 100, include: { items: true } });
  return <><PageTitle title={t('طلباتي وفواتيري', 'Orders and invoices')} />{os.length ? <ul className="grid gap-3">{os.map((o) => <li key={o.id}><Link href={`/account/orders/${o.id}`} className="card flex flex-wrap items-center gap-x-5 gap-y-1 p-4 transition hover:border-primary/40"><div className="min-w-0 flex-1 basis-60"><p className="truncate font-medium text-ink">{o.items.map((i) => i.title).join('، ')}</p><p className="num text-[13px] text-muted"><span dir="ltr">{o.number}</span> · {date(o.createdAt, l)}</p></div><Status s={`O_${o.status}`} l={l} /><b className="num font-display text-ink">{sar(o.total, l)}</b></Link></li>)}</ul> : <Empty icon="ScrollText" title={t('لا طلبات بعد', 'No orders yet')}><Link href="/explore" className="btn-primary">{t('استكشف المنتجات', 'Explore products')}</Link></Empty>}</>;
}
