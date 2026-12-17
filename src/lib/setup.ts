import 'server-only';
import { cache } from 'react';
import { db } from './db';
import type { Store } from '@/generated/prisma/client';

type T = (ar: string, en: string) => string;
export const STEPS = ['look', 'about', 'link', 'product', 'gateway', 'payout', 'share'] as const;
export type Step = (typeof STEPS)[number];
/** خطوات تجهيز المتجر. الخطوة تكتمل حين يحفظها البائع، أو حين تكون بياناتها موجودة من قبل. */
export const setupOf = cache(async (s: Store, t: T) => {
  const saved = s.setup as Partial<Record<Step, boolean>>;
  const products = await db.product.count({ where: { storeId: s.id, status: { not: 'DELETED' } } });
  const steps: { key: Step; icon: string; title: string; text: string; href: string; done: boolean }[] = [
    { key: 'look', icon: 'Palette', title: t('واجهة المتجر', 'Storefront'), text: t('الشعار والغلاف واللون', 'Logo, cover and colour'), href: '/seller/setup/look', done: !!saved.look || !!s.logoFileId },
    { key: 'about', icon: 'Store', title: t('التعريف بالمتجر', 'About your store'), text: t('الاسم والوصف وحسابات التواصل', 'Name, description and socials'), href: '/seller/setup/about', done: !!saved.about },
    { key: 'link', icon: 'Globe', title: t('رابط المتجر', 'Store link'), text: t('العنوان الذي ترسله لزبائنك', 'The address you share'), href: '/seller/setup/link', done: !!saved.link },
    { key: 'product', icon: 'Package', title: t('أول منتج', 'First product'), text: t('ملف أو كود يُسلَّم تلقائيًا بعد الدفع', 'A file or code, delivered after payment'), href: products ? '/seller/products' : '/seller/products/new', done: products > 0 },
{ key: 'gateway', icon: 'CreditCard', title: t('بوابة الدفع', 'Payment gateway'), text: t('أضفها لكي تصلك الأموال', 'Add it to get paid'), href: '/seller/setup/gateway', done: !!saved.gateway || s.payEnabled },
    { key: 'payout', icon: 'Banknote', title: t('حساب سحب الأرباح', 'Withdrawal account'), text: t('البنك الذي نحوّل إليه رصيد محفظتك', 'The bank we send your wallet balance to'), href: '/seller/setup/payout', done: !!saved.payout },
    { key: 'share', icon: 'Share2', title: t('شارك متجرك', 'Share your store'), text: t('انسخ رابطك وابدأ', 'Copy your link and start'), href: '/seller/setup/share', done: !!saved.share },
  ];
  return { steps, done: steps.filter((x) => x.done).length, left: steps.filter((x) => !x.done).length, next: steps.find((x) => !x.done) };
});
