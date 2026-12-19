import type { ReactNode } from 'react';
import { db } from '@/lib/db';
import { can, requirePerm, type Perm } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { DashShell } from '@/components/dash';
export const metadata = { robots: { index: false } };
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await requirePerm('stats'); const { t } = await getT();
  const [{ s, p, w, k, r, issues }] = await db.$queryRaw<{ s: number; p: number; w: number; k: number; r: number; issues: number }[]>`SELECT
    (SELECT count(*) FROM "Store" WHERE "status"='PENDING')::int s, (SELECT count(*) FROM "Product" WHERE "status"='PENDING' OR ("pendingChanges" AND "status"='APPROVED'))::int p,
    (SELECT count(*) FROM "Withdrawal" WHERE "status"='REQUESTED')::int w, (SELECT count(*) FROM "Ticket" WHERE "status"='OPEN')::int k,
    ((SELECT count(*) FROM "ReviewReport" WHERE "status"='OPEN') + (SELECT count(*) FROM "ProductReport" WHERE "status"='OPEN'))::int r, (SELECT count(*) FROM "Issue" WHERE "status"='OPEN' AND "severity"='HIGH')::int issues`;
  const items: [Perm, string, string, string, number?][] = [['stats', '/admin', t('الإحصائيات', 'Statistics'), 'LayoutDashboard'], ['settings', '/admin/monitor', t('فحص المشاكل', 'Issue checker'), 'Activity', issues], ['users', '/admin/users', t('المستخدمون', 'Users'), 'Users'], ['sellers', '/admin/sellers', t('البائعون', 'Sellers'), 'Store', s], ['products', '/admin/products', t('المنتجات', 'Products'), 'Package', p], ['content', '/admin/categories', t('التصنيفات', 'Categories'), 'Folder'], ['content', '/admin/home', t('الصفحة الرئيسية', 'Homepage'), 'Layout'], ['finance', '/admin/orders', t('الطلبات والمدفوعات', 'Orders and payments'), 'Banknote'], ['finance', '/admin/withdrawals', t('السحوبات', 'Withdrawals'), 'Wallet', w], ['coupons', '/admin/coupons', t('الكوبونات', 'Coupons'), 'TicketPercent'], ['reports', '/admin/reports', t('البلاغات', 'Reports'), 'Flag', r], ['tickets', '/admin/tickets', t('الدعم والنزاعات', 'Support and disputes'), 'LifeBuoy', k], ['settings', '/admin/plans', t('الباقات', 'Plans'), 'Crown'], ['content', '/admin/pages', t('صفحات الموقع', 'Site pages'), 'Newspaper'], ['settings', '/admin/settings', t('الإعدادات', 'Settings'), 'Settings'], ['audit', '/admin/audit', t('سجل النشاط', 'Activity log'), 'ScrollText']];
  const allowed = items.filter((i) => can(u.role, i[0])).map(([, href, label, icon, n]) => ({ href, label, icon, n, exact: href === '/admin' }));
  const pick = (hrefs: string[]) => allowed.filter((x) => hrefs.includes(x.href));
  const groups = [
    { title: t('عام', 'General'), items: pick(['/admin', '/admin/monitor', '/admin/orders', '/admin/withdrawals']) },
    { title: t('السوق', 'Marketplace'), items: pick(['/admin/sellers', '/admin/products', '/admin/users', '/admin/coupons', '/admin/reports', '/admin/tickets']) },
    { title: t('المحتوى والإعدادات', 'Content and settings'), items: pick(['/admin/categories', '/admin/home', '/admin/pages', '/admin/plans', '/admin/settings', '/admin/audit']) },
    { title: t('المنصة', 'Platform'), items: [{ href: '/market', label: t('عرض السوق', 'View market'), icon: 'Store' }] },
  ].filter((g) => g.items.length);
  return <DashShell user={u} groups={groups}>{children}</DashShell>;
}
