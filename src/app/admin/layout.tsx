import type { ReactNode } from 'react';
import { db } from '@/lib/db';
import { can, requirePerm, type Perm } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { SideNav } from '@/components/nav';
export const metadata = { robots: { index: false } };
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await requirePerm('stats'); const { t } = await getT();
  const [s, p, w, k, r1, r2] = await Promise.all([db.store.count({ where: { status: 'PENDING' } }), db.product.count({ where: { OR: [{ status: 'PENDING' }, { pendingChanges: true, status: 'APPROVED' }] } }), db.withdrawal.count({ where: { status: 'REQUESTED' } }), db.ticket.count({ where: { status: 'OPEN' } }), db.reviewReport.count({ where: { status: 'OPEN' } }), db.productReport.count({ where: { status: 'OPEN' } })]);
  const items: [Perm, string, string, string, number?][] = [['stats', '/admin', t('الإحصائيات', 'Statistics'), 'LayoutDashboard'], ['users', '/admin/users', t('المستخدمون', 'Users'), 'Users'], ['sellers', '/admin/sellers', t('البائعون', 'Sellers'), 'Store', s], ['products', '/admin/products', t('المنتجات', 'Products'), 'Package', p], ['content', '/admin/categories', t('التصنيفات', 'Categories'), 'Folder'], ['content', '/admin/home', t('الصفحة الرئيسية', 'Homepage'), 'Layout'], ['finance', '/admin/orders', t('الطلبات والمدفوعات', 'Orders and payments'), 'Banknote'], ['finance', '/admin/withdrawals', t('السحوبات', 'Withdrawals'), 'Wallet', w], ['coupons', '/admin/coupons', t('الكوبونات', 'Coupons'), 'TicketPercent'], ['reports', '/admin/reports', t('البلاغات', 'Reports'), 'Flag', r1 + r2], ['tickets', '/admin/tickets', t('الدعم والنزاعات', 'Support and disputes'), 'LifeBuoy', k], ['settings', '/admin/plans', t('الباقات', 'Plans'), 'Crown'], ['content', '/admin/pages', t('صفحات الموقع', 'Site pages'), 'Newspaper'], ['settings', '/admin/settings', t('الإعدادات', 'Settings'), 'Settings'], ['audit', '/admin/audit', t('سجل النشاط', 'Activity log'), 'ScrollText']];
  return <div className="wrap grid gap-6 pt-6 lg:grid-cols-[236px_1fr]"><SideNav title={t('لوحة الإدارة', 'Admin')} items={items.filter((i) => can(u.role, i[0])).map(([, href, label, icon, n]) => ({ href, label, icon, n }))} /><div className="min-w-0">{children}</div></div>;
}
