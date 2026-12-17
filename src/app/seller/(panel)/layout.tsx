import Link from '@/components/link';
import type { ReactNode } from 'react';
import { requireSeller } from '@/lib/auth';
import { setupOf } from '@/lib/setup';
import { getT } from '@/lib/i18n';
import { SideNav } from '@/components/nav';
import { StoreLogo } from '@/components/ui';
export default async function Layout({ children }: { children: ReactNode }) {
  const { store } = await requireSeller(); const { t } = await getT(); const { left } = await setupOf(store, t);
  return <div className="wrap grid gap-6 pt-6 lg:grid-cols-[236px_1fr]"><div className="min-w-0"><Link href={`/${store.slug}`} className="mb-3 flex items-center gap-3 rounded-2xl p-1"><StoreLogo s={store} size={44} /><span className="min-w-0"><b className="block truncate font-display font-semibold text-ink">{store.name}</b><span className="text-[13px] text-primary">{t('عرض المتجر', 'View store')}</span></span></Link><SideNav title={t('لوحة البائع', 'Seller')} items={[{ href: '/seller', label: t('نظرة عامة', 'Overview'), icon: 'LayoutDashboard' }, ...(left ? [{ href: '/seller/setup', label: t('جهّز متجرك', 'Set up store'), icon: 'Sparkles', n: left }] : []), { href: '/seller/products', label: t('المنتجات', 'Products'), icon: 'Package' }, { href: '/seller/orders', label: t('الطلبات', 'Orders'), icon: 'ShoppingBag' }, { href: '/seller/wallet', label: t('المحفظة', 'Wallet'), icon: 'Wallet' }, { href: '/seller/coupons', label: t('التسويق', 'Marketing'), icon: 'TicketPercent' }, { href: '/seller/store', label: t('إعداد المتجر', 'Store setup'), icon: 'Store' }, { href: '/seller/plan', label: t('الباقة', 'Plan'), icon: 'Crown' }]} /></div><div className="min-w-0">{children}</div></div>;
}
