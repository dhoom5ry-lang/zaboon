import type { ReactNode } from 'react';
import { db } from '@/lib/db';
import { can, requirePerm, type Perm } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { SideNav } from '@/components/nav';
export const metadata = { robots: { index: false } };
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await requirePerm('stats'); const { t } = await getT();
  const [{ s, p, w, k, r, issues }] = await db.$queryRaw<{ s: number; p: number; w: number; k: number; r: number; issues: number }[]>`SELECT
    (SELECT count(*) FROM "Store" WHERE "status"='PENDING')::int s, (SELECT count(*) FROM "Product" WHERE "status"='PENDING' OR ("pendingChanges" AND "status"='APPROVED'))::int p,
    (SELECT count(*) FROM "Withdrawal" WHERE "status"='REQUESTED')::int w, (SELECT count(*) FROM "Ticket" WHERE "status"='OPEN')::int k,
    ((SELECT count(*) FROM "ReviewReport" WHERE "status"='OPEN') + (SELECT count(*) FROM "ProductReport" WHERE "status"='OPEN'))::int r, (SELECT count(*) FROM "Issue" WHERE "status"='OPEN' AND "severity"='HIGH')::int issues`;
  const items: [Perm, string, string, string, number?][] = [['stats', '/admin', t('الإحصائيات', 'Statistics'), 'LayoutDashboard'], ['settings', '/admin/monitor', t('فحص المشاكل', 'Issue checker'), 'Activity', issues], ['users', '/admin/users', t('المستخدمون', 'Users'), 'Users'], ['sellers', '/admin/sellers', t('البائعون', 'Sellers'), 'Store', s], ['products', '/admin/products', t('المنتجات', 'Products'), 'Package', p], ['content', '/admin/categories', t('التصنيفات', 'Categories'), 'Folder'], ['content', '/admin/home', t('الصفحة الرئيسية', 'Homepage'), 'Layout'], ['finance', '/admin/orders', t('الطلبات والمدفوعات', 'Orders and payments'), 'Banknote'], ['finance', '/admin/withdrawals', t('السحوبات', 'Withdrawals'), 'Wallet', w], ['coupons', '/admin/coupons', t('الكوبونات', 'Coupons'), 'TicketPercent'], ['reports', '/admin/reports', t('البلاغات', 'Reports'), 'Flag', r], ['tickets', '/admin/tickets', t('الدعم والنزاعات', 'Support and disputes'), 'LifeBuoy', k], ['settings', '/admin/plans', t('الباقات', 'Plans'), 'Crown'], ['content', '/admin/pages', t('صفحات الموقع', 'Site pages'), 'Newspaper'], ['settings', '/admin/settings', t('الإعدادات', 'Settings'), 'Settings'], ['audit', '/admin/audit', t('سجل النشاط', 'Activity log'), 'ScrollText']];
  return <div className="wrap grid gap-6 pt-6 lg:grid-cols-[236px_1fr]"><SideNav title={t('لوحة الإدارة', 'Admin')} items={items.filter((i) => can(u.role, i[0])).map(([, href, label, icon, n]) => ({ href, label, icon, n }))} /><div className="min-w-0">{children}</div></div>;
}
