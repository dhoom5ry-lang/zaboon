import type { ReactNode } from 'react';
import { requireSeller } from '@/lib/auth';
import { setupOf } from '@/lib/setup';
import { getT } from '@/lib/i18n';
import { DashShell } from '@/components/dash';
export default async function Layout({ children }: { children: ReactNode }) {
  const { user, store } = await requireSeller(); const { t } = await getT(); const { left } = await setupOf(store, t);
  return <DashShell user={user} store={store} banner={{ text: t('شارك رابط متجرك في حساباتك، وتابع من وين يجيك الزبون.', 'Share your store link and see where buyers come from.'), href: '/seller/setup/share', cta: t('روابط جاهزة', 'Ready links') }} groups={[
    { title: t('عام', 'General'), items: [
      { href: '/seller', exact: true, label: t('الرئيسية', 'Home'), icon: 'House' },
      ...(left ? [{ href: '/seller/setup', label: t('جهّز متجرك', 'Set up store'), icon: 'Sparkles', n: left }] : []),
      { href: '/seller/orders', label: t('الطلبات', 'Orders'), icon: 'ShoppingBag' },
      { href: '/seller/products', label: t('المنتجات', 'Products'), icon: 'Package' },
      { href: '/seller/customers', label: t('العملاء', 'Customers'), icon: 'Users' },
      { href: '/seller/coupons', label: t('التسويق', 'Marketing'), icon: 'TicketPercent' },
      { href: '/seller/wallet', label: t('المحفظة والسحب', 'Wallet'), icon: 'Wallet' },
      { href: '/seller/plan', label: t('الباقة', 'Plan'), icon: 'Crown' },
      { href: '/seller/store/design', label: t('تصميم المتجر', 'Store design'), icon: 'Palette' },
      { href: '/seller/store', exact: true, label: t('إعدادات المتجر', 'Store settings'), icon: 'Settings' },
    ] },
    { title: t('المنصة', 'Platform'), items: [
      { href: '/market', label: t('سوق زَبون', 'ZABOON market'), icon: 'Store' },
      { href: '/page/help', label: t('مركز المساعدة', 'Help centre'), icon: 'LifeBuoy' },
      { href: '/contact', label: t('تواصل معنا', 'Contact us'), icon: 'MessageCircle' },
    ] },
  ]}>{children}</DashShell>;
}
