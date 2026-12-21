import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './globals.css';
import { getT } from '@/lib/i18n';
import { getSettings } from '@/lib/settings';
import { env } from '@/lib/env';
import { getUser } from '@/lib/auth';
import { LocaleProvider, Toaster } from '@/components/client';
import { headers } from 'next/headers';
import { WATCH } from '@/lib/watch';
import { Progress } from '@/components/progress';
import { AppIcon } from '@/components/brand';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT(); const s = await getSettings();
  const name = t(s.nameAr, s.nameEn), title = `${name} | ${t('سوق المنتجات الرقمية', 'Digital products marketplace')}`, description = t(s.taglineAr, s.taglineEn);
  return { metadataBase: new URL(env.appUrl), title: { default: title, template: `%s | ${name}` }, description, openGraph: { title, description, siteName: name, type: 'website' }, appleWebApp: { capable: true, title: name } };
}
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function Layout({ children }: { children: ReactNode }) {
  void getUser().catch(() => {}); // يبدأ مع الإعدادات في الوقت نفسه بدل أن ينتظرها
  const { locale, dir, t } = await getT(); const s = await getSettings();
  // صفحات الدخول تبقى مفتوحة وقت الصيانة، حتى يقدر المشرف يدخل ويطفيها
  const authPage = /^\/(login|forgot|reset|verify|logout)(\/|\?|$)/.test((await headers()).get('x-path') ?? '');
  const closed = s.maintenance && !authPage && (await getUser())?.role !== 'ADMIN';
  return (
    <html lang={locale} dir={dir} style={{ '--zb-primary': s.primary, '--zb-ink': s.ink } as React.CSSProperties}>
      <body>
        <script nonce={(await headers()).get('x-nonce') ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: WATCH }} />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[99] focus:rounded-xl focus:bg-white focus:p-3">{t('تخطَّ إلى المحتوى', 'Skip to content')}</a>
        <LocaleProvider locale={locale}>
          {closed ? <main className="grid min-h-screen place-items-center p-6 text-center"><div><div className="mb-5 flex justify-center"><AppIcon size={72} /></div><h1 className="text-2xl">{t('نجري صيانة قصيرة', 'We are doing brief maintenance')}</h1><p className="mt-2 text-muted">{t('مشترياتك محفوظة. عد إلينا بعد قليل.', 'Your purchases are safe. Please come back soon.')}</p><a href="/login" className="mt-6 inline-block text-sm text-muted underline underline-offset-4">{t('دخول الإدارة', 'Admin sign in')}</a></div></main> : children}
          <Toaster />
          <Suspense><Progress /></Suspense>
        </LocaleProvider>
      </body>
    </html>
  );
}
