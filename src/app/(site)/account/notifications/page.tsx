import Link from '@/components/link';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { dateTime } from '@/lib/format';
import { markNotificationsRead } from '@/actions/shop';
import { Icon } from '@/components/icons';
import { Empty, PageTitle } from '@/components/ui';
const IC: Record<string, string> = { order: 'ShoppingBag', sale: 'Banknote', product: 'Package', withdrawal: 'Wallet', refund: 'Wallet', review: 'Star', price: 'Tag', update: 'Download', seller: 'Store', ticket: 'MessageCircle', report: 'Flag', reward: 'Gift', follow: 'Store', finance: 'ChartColumn', plan: 'Crown' };
export default async function Notes() {
  const u = await requireUser('/account/notifications'); const { t, locale: l } = await getT(); const ns = await db.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 100 });
  return <><PageTitle title={t('الإشعارات', 'Notifications')}>{ns.some((n) => !n.readAt) && <form action={markNotificationsRead}><button className="btn-line btn-sm">{t('تحديد الكل كمقروء', 'Mark all as read')}</button></form>}</PageTitle>{ns.length ? <ul className="card divide-y">{ns.map((n) => { const b = <><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${n.readAt ? 'bg-paper text-muted' : 'bg-tint text-primary'}`}><Icon name={IC[n.type] ?? 'Bell'} size={19} /></span><span className="min-w-0 flex-1"><span className={`block text-[15px] ${n.readAt ? '' : 'font-semibold text-ink'}`}>{t(n.titleAr, n.titleEn)}</span><span className="num text-[13px] text-muted">{dateTime(n.createdAt, l)}</span></span></>; return <li key={n.id}>{n.href ? <Link href={n.href} className="flex items-start gap-3 p-4 hover:bg-paper">{b}</Link> : <div className="flex items-start gap-3 p-4">{b}</div>}</li>; })}</ul> : <Empty icon="Bell" title={t('لا إشعارات بعد', 'No notifications yet')} text={t('تصلك هنا تأكيدات الشراء وتحديثات منتجاتك وانخفاض الأسعار.', 'Purchase confirmations, updates and price drops land here.')} />}</>;
}
