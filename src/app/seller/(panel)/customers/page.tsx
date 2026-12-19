import { db } from '@/lib/db';
import { requireSeller } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { dateTime, num, sar } from '@/lib/format';
import { SOURCES } from '@/lib/sources';
import { Empty, PageTitle, Stat, TableBox } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('العملاء', 'Customers') }; }
/** عملاء المتجر: من اشترى منك، كم مرة، وكم دفع. الاسم الأول فقط حفاظًا على الخصوصية. */
export default async function Customers() {
  const { store } = await requireSeller(); const { t, locale: l } = await getT();
  const rows = await db.$queryRaw<{ userId: string; name: string; n: number; paid: number; last: Date; source: string }[]>`
    SELECT o."userId", u."name", count(DISTINCT o."id")::int n, sum(i."paid")::int paid, max(o."paidAt") last,
      (array_agg(o."source" ORDER BY o."paidAt"))[1] source
    FROM "OrderItem" i JOIN "Order" o ON o."id" = i."orderId" JOIN "User" u ON u."id" = o."userId"
    WHERE i."storeId" = ${store.id} AND i."refundedAt" IS NULL AND o."status" IN ('PAID', 'PARTIALLY_REFUNDED')
    GROUP BY o."userId", u."name" ORDER BY max(o."paidAt") DESC LIMIT 500`;
  const month = new Date(Date.now() - 30 * 864e5), repeat = rows.filter((r) => r.n > 1).length, total = rows.reduce((a, r) => a + r.paid, 0);
  return <><PageTitle title={t('العملاء', 'Customers')} sub={t('يظهر الاسم الأول فقط حفاظًا على خصوصية المشترين.', 'Only first names are shown, to protect buyers.')} />
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label={t('إجمالي العملاء', 'All customers')} value={num(rows.length)} /><Stat label={t('عملاء هذا الشهر', 'This month')} value={num(rows.filter((r) => new Date(r.last) >= month).length)} /><Stat label={t('عملاء رجعوا يشترون', 'Returning')} value={num(repeat)} sub={rows.length ? `${Math.round((repeat / rows.length) * 100)}%` : undefined} /><Stat label={t('متوسط ما يدفعه العميل', 'Average per customer')} value={rows.length ? sar(Math.round(total / rows.length), l) : '—'} /></div>
    {rows.length ? <TableBox><thead><tr>{[t('العميل', 'Customer'), t('الطلبات', 'Orders'), t('مجموع المشتريات', 'Total spent'), t('آخر شراء', 'Last purchase'), t('جاء من', 'Came from')].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.userId}><td><span className="flex items-center gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-sm font-bold text-primary">{r.name[0]}</span><b className="font-semibold text-ink">{r.name.split(' ')[0]}</b>{r.n > 1 && <span className="badge bg-[#e8f8f3] text-good">{t('عميل دائم', 'Returning')}</span>}</span></td><td className="num">{num(r.n)}</td><td className="num font-semibold whitespace-nowrap">{sar(r.paid, l)}</td><td className="num whitespace-nowrap text-muted">{dateTime(new Date(r.last), l)}</td><td>{SOURCES[r.source] ? t(...SOURCES[r.source]) : t('مباشر', 'Direct')}</td></tr>)}</tbody></TableBox>
      : <Empty icon="Users" title={t('ما عندك عملاء للحين', 'No customers yet')} text={t('أول ما يشتري منك أحد، بيظهر هنا مع عدد طلباته ومجموع ما دفع.', 'Once someone buys from you, they show up here with their orders and total spent.')} />}
  </>;
}
