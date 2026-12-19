import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { getT } from '@/lib/i18n';
import type { User, Store } from '@/generated/prisma/client';
import Link from './link';
import { Wordmark } from './brand';
import { StoreLogo } from './ui';
import { DashBanner, DashNav, DashMenu, ThemeToggle, type DashGroup } from './dash-client';
import { BellLink, LangButton } from './nav';

export type { DashGroup };

/** إطار لوحات التحكم بتخطيط رمز: شريط جانبي بمجموعات، شريط علوي، وشريط إعلان. */
export async function DashShell({ groups, user, store, children, banner }: { groups: DashGroup[]; user: Pick<User, 'id' | 'name' | 'email'>; store?: Pick<Store, 'name' | 'slug' | 'logoFileId' | 'accent'> | null; children: ReactNode; banner?: { text: string; href: string; cta: string } }) {
  const { t } = await getT();
  const theme = (await cookies()).get('zb_theme')?.value === 'light' ? 'light' : 'dark';
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
  const side = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-5"><Link href="/market" aria-label={t('زَبون', 'ZABOON')}><Wordmark height={34} className="text-ink" /></Link></div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"><DashNav groups={groups} /></div>
      <div className="shrink-0 border-t p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-sm font-bold text-white">{user.name[0]}</span>
          <span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold text-ink">{user.name}</b><span className="block truncate text-xs text-muted" dir="ltr">{user.email}</span></span>
          <form action="/logout" method="post"><button className="rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-paper hover:text-bad">{t('خروج', 'Sign out')}</button></form>
        </div>
      </div>
    </div>
  );
  return (
    <div className="dash" data-theme={theme}>
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[264px] border-e bg-white lg:block">{side}</aside>
      <div className="lg:ps-[264px]">
        <header className="sticky top-0 z-30 border-b dash-top">
          <div className="flex h-16 items-center gap-1.5 px-4 sm:px-6">
            <DashMenu label={t('القائمة', 'Menu')}>{side}</DashMenu>
            {store ? <Link href={`/${store.slug}`} target="_blank" className="flex min-h-10 min-w-0 items-center gap-2 rounded-xl border bg-white px-2.5 text-sm font-semibold text-ink hover:border-primary/50"><StoreLogo s={store} size={26} /><span className="truncate">{store.name}</span></Link> : <span className="lg:hidden"><Wordmark height={28} className="text-ink" /></span>}
            <div className="ms-auto flex items-center gap-0.5">
              {store && <Link href={`/${store.slug}`} target="_blank" className="icon-btn max-sm:hidden" aria-label={t('عرض المتجر', 'View store')}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg></Link>}
              <BellLink n={unread} />
              <ThemeToggle theme={theme} />
              <LangButton />
            </div>
          </div>
        </header>
        {banner && <DashBanner {...banner} />}
        <main id="main" className="px-4 pt-6 pb-16 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
