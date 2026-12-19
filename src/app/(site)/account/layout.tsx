import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { SideNav } from '@/components/nav';
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await requireUser((await headers()).get('x-path') ?? '/account'); const { t } = await getT();
  const n = await db.notification.count({ where: { userId: u.id, readAt: null } });
  return <div className="wrap grid gap-6 pt-8 lg:grid-cols-[236px_1fr]"><div className="no-print min-w-0"><SideNav title={t('حسابي', 'Account')} items={[{ href: '/account', label: t('الملف الشخصي', 'Profile'), icon: 'User' }, { href: '/account/library', label: t('مكتبتي الرقمية', 'My library'), icon: 'LibraryBig' }, { href: '/account/orders', label: t('طلباتي وفواتيري', 'Orders and invoices'), icon: 'ScrollText' }, { href: '/account/favorites', label: t('المفضلة', 'Favourites'), icon: 'Heart' }, { href: '/account/notifications', label: t('الإشعارات', 'Notifications'), icon: 'Bell', n }, { href: '/account/tickets', label: t('الدعم', 'Support'), icon: 'LifeBuoy' }]} /></div><div className="min-w-0">{children}</div></div>;
}
