import Link from '@/components/link';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { db } from '@/lib/db';
import { can, requirePerm } from '@/lib/auth';
import { integrationStatus } from '@/lib/env';
import { salesByDay, sum } from '@/lib/reports';
import { getT } from '@/lib/i18n';
import { num, sar } from '@/lib/format';
import { testEmail } from '@/actions/admin';
import { ActionForm, Submit } from '@/components/client';
import { BarChart, PageTitle, Panel, Stat } from '@/components/ui';
export default async function Admin() {
  const u = await requirePerm('stats'); const { t, locale: l } = await getT(); const money = can(u.role, 'finance');
  const ok = { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] as ('PAID' | 'PARTIALLY_REFUNDED')[] } };
  const [tot, users, stores, products, orders, wd, plans, days, top, demo] = await Promise.all([db.orderItem.aggregate({ where: { refundedAt: null, order: ok }, _sum: { paid: true, commission: true } }), db.user.count(), db.store.count({ where: { status: 'APPROVED' } }), db.product.count({ where: { status: 'APPROVED' } }), db.order.count({ where: ok }), db.withdrawal.aggregate({ where: { status: 'REQUESTED' }, _sum: { amount: true }, _count: true }), db.payment.aggregate({ where: { purpose: 'PLAN', status: 'PAID' }, _sum: { amount: true } }), salesByDay(30), db.product.findMany({ where: { status: 'APPROVED' }, orderBy: { salesCount: 'desc' }, take: 6, include: { store: { select: { name: true } } } }), db.product.count({ where: { isDemo: true } })]);
  const com = tot._sum.commission ?? 0, pl = plans._sum.amount ?? 0, integ = integrationStatus();
  return <><PageTitle title={t('الإحصائيات', 'Statistics')} sub={demo ? t('الأرقام تشمل بيانات العرض وطلبات الاختبار. احذفها من الإعدادات قبل الإطلاق.', 'Figures include sample data and test orders. Remove them in Settings before launch.') : undefined} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{money && <><Stat label={t('إجمالي المبيعات', 'Total sales')} value={sar(tot._sum.paid ?? 0, l)} /><Stat label={t('عمولات المنصة', 'Commissions')} value={sar(com, l)} /><Stat label={t('إيراد المنصة', 'Platform revenue')} value={sar(com + pl, l)} sub={t('عمولات + باقات، قبل رسوم الدفع', 'Fees + plans, before gateway costs')} /><Stat label={t('مبيعات اليوم', 'Today')} value={sar(days.at(-1)!.v, l)} sub={`${t('30 يومًا:', '30 days:')} ${sar(sum(days), l)}`} /></>}<Stat label={t('المستخدمون', 'Users')} value={num(users)} /><Stat label={t('المتاجر النشطة', 'Active stores')} value={num(stores)} /><Stat label={t('المنتجات المنشورة', 'Live products')} value={num(products)} /><Stat label={t('الطلبات المكتملة', 'Completed orders')} value={num(orders)} />{money && <Stat label={t('طلبات سحب معلّقة', 'Pending withdrawals')} value={num(wd._count)} sub={sar(wd._sum.amount ?? 0, l)} />}</div>
    {money && <Panel title={t('المبيعات اليومية، آخر 30 يومًا', 'Daily sales, last 30 days')} className="mt-5"><BarChart data={days} fmt={(n) => sar(n, l)} label={t('المبيعات اليومية', 'Daily sales')} /></Panel>}
    <div className="mt-5 grid gap-5 xl:grid-cols-2"><Panel title={t('الأكثر مبيعًا', 'Top products')}><ol className="divide-y">{top.map((p) => <li key={p.id} className="flex items-center gap-3 py-2.5 text-[15px]"><Link href={`/product/${p.slug}`} className="min-w-0 flex-1 truncate font-medium text-ink hover:text-primary">{p.title}</Link><span className="text-[13px] text-muted">{p.store.name}</span><b className="num w-10 text-end">{num(p.salesCount)}</b></li>)}</ol></Panel>
      <Panel title={t('جاهزية التشغيل', 'Launch readiness')}><ul className="space-y-4">{integ.map((i) => <li key={i.key} className="flex gap-3">{i.ok ? <CircleCheck size={21} className="mt-0.5 shrink-0 text-good" /> : <CircleAlert size={21} className="mt-0.5 shrink-0 text-warn" />}<div className="min-w-0"><b className="font-semibold text-ink">{t(i.ar, i.en)}</b>{i.ok ? <p className="text-sm text-muted">{t('مضبوط', 'Configured')}</p>  : <><p className="text-sm text-muted">{t(i.noteAr, i.noteEn)}</p><code className="mt-1 block text-xs break-words text-ink" dir="ltr">{i.vars}</code></>}{i.key === 'email' && i.ok && can(u.role, 'settings') && <ActionForm action={testEmail} className="mt-2"><Submit className="btn-soft btn-sm">{t('أرسل لي رسالة تجربة', 'Send me a test email')}</Submit></ActionForm>}</div></li>)}</ul></Panel></div></>;
}
