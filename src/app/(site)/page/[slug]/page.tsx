import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { date } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { Prose } from '@/components/prose';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { const p = await db.page.findUnique({ where: { slug: (await params).slug } }); const { t } = await getT(); return p ? { title: t(p.titleAr, p.titleEn) } : {}; }
export default async function Static({ params }: P) {
  const { slug } = await params; const { t, locale: l } = await getT(); const all = await db.page.findMany(); const p = all.find((x) => x.slug === slug); if (!p) notFound();
  const order = ['about', 'how', 'help', 'faq', 'terms', 'privacy', 'refund', 'sellers', 'digital', 'ip', 'copyright'];
  return <div className="wrap grid gap-8 pt-8 lg:grid-cols-[240px_1fr]"><nav className="scroller min-w-0 !gap-2 lg:!block lg:space-y-1" aria-label={t('صفحات المعلومات', 'Information')}>{all.sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug)).map((x) => <Link key={x.slug} href={`/page/${x.slug}`} aria-current={x.slug === slug ? 'page' : undefined} className={`flex min-h-11 shrink-0 items-center rounded-xl px-4 text-[15px] ${x.slug === slug ? 'bg-tint font-semibold text-primary' : 'text-ink max-lg:border max-lg:bg-white hover:bg-white'}`}>{t(x.titleAr, x.titleEn)}</Link>)}</nav><article className="card min-w-0 p-6 sm:p-10"><h1 className="text-[28px]">{t(p.titleAr, p.titleEn)}</h1><p className="mt-1 mb-6 text-[13px] text-muted">{t('آخر تحديث', 'Last updated')} {date(p.updatedAt, l)}</p><Prose text={t(p.bodyAr, p.bodyEn)} />{['help', 'faq', 'refund', 'copyright'].includes(slug) && <div className="mt-8 flex flex-wrap gap-2 border-t pt-6"><Link href="/contact" className="btn-primary">{t('تواصل معنا', 'Contact us')}</Link>{slug === 'copyright' && <Link href="/report" className="btn-line">{t('الإبلاغ عن منتج', 'Report a product')}</Link>}</div>}</article></div>;
}
