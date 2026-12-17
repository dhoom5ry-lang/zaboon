import Link from '@/components/link';
import { db } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { dateTime } from '@/lib/format';
import { Tabs } from '@/components/admin-bits';
import { Empty, PageTitle, Status, Tag } from '@/components/ui';
export default async function K({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePerm('tickets'); const { t, locale: l } = await getT(); const { tab = 'open' } = await searchParams;
  const ks = await db.ticket.findMany({ where: tab === 'dispute' ? { kind: 'DISPUTE' } : tab === 'all' ? {} : { status: 'OPEN' }, orderBy: { updatedAt: tab === 'open' ? 'asc' : 'desc' }, take: 100 });
  return <><PageTitle title={t('الدعم والنزاعات', 'Support and disputes')} /><Tabs items={[['open', t('تنتظر ردًا', 'Awaiting reply')], ['dispute', t('نزاعات الطلبات', 'Order disputes')], ['all', t('الكل', 'All')]].map(([k, v]) => ({ href: `/admin/tickets?tab=${k}`, label: v, on: tab === k }))} />{ks.length ? <ul className="card divide-y">{ks.map((k) => <li key={k.id}><Link href={`/admin/tickets/${k.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-paper"><span className="num text-sm text-muted">#{k.number}</span><span className="min-w-0 flex-1 basis-52"><b className="block truncate font-medium text-ink">{k.subject}</b><span className="num text-[13px] text-muted">{k.email} · {dateTime(k.updatedAt, l)}</span></span>{k.kind === 'DISPUTE' && <Tag tone="warn">{t('نزاع', 'Dispute')}</Tag>}<Status s={`T_${k.status}`} l={l} /></Link></li>)}</ul> : <Empty icon="LifeBuoy" title={t('لا تذاكر هنا', 'No tickets here')} />}</>;
}
