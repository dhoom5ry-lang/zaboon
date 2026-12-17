import Link from '@/components/link';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { requireSeller } from '@/lib/auth';
import { planOf } from '@/lib/plans';
import { getT } from '@/lib/i18n';
import { saveCoupon, toggleCoupon } from '@/actions/seller';
import { CopyText } from '@/components/client';
import { CouponForm, CouponTable } from '@/components/coupons';
import { PageTitle, Panel } from '@/components/ui';
export default async function Coupons() {
  const { store } = await requireSeller(); const { t } = await getT(); const plan = await planOf(store);
  const [cs, sums, ps] = await Promise.all([db.coupon.findMany({ where: { storeId: store.id }, orderBy: { createdAt: 'desc' } }), db.couponRedemption.groupBy({ by: ['couponId'], where: { coupon: { storeId: store.id } }, _sum: { amount: true } }), db.product.findMany({ where: { storeId: store.id, status: 'APPROVED' }, orderBy: { viewsCount: 'desc' }, select: { id: true, title: true, slug: true, viewsCount: true } })]);
  return <><PageTitle title={t('التسويق', 'Marketing')} sub={t('كوبونات متجرك وروابط منتجاتك. العروض المؤقتة تضبطها من صفحة كل منتج.', 'Coupons and product links. Timed sales are set on each product.')} /><div className="grid gap-5">{plan?.marketingTools ? <CouponForm action={saveCoupon}>{ps.length > 0 && <details className="sm:col-span-3"><summary className="text-sm font-medium text-primary">{t('حصره في منتجات محددة', 'Limit to certain products')}</summary><div className="mt-2 grid sm:grid-cols-2">{ps.map((p) => <label key={p.id} className="flex min-h-10 items-center gap-2.5 text-[15px]"><input type="checkbox" name="products" value={p.id} className="accent-[var(--color-primary)]" />{p.title}</label>)}</div></details>}</CouponForm> : <Panel><p className="text-[15px]">{t('الكوبونات متاحة في الباقة الاحترافية والمميزة.', 'Coupons are part of the Pro and Premium plans.')}</p><Link href="/seller/plan" className="btn-primary mt-4">{t('عرض الباقات', 'See plans')}</Link></Panel>}<CouponTable cs={cs.map((c) => ({ ...c, _sum: sums.find((s) => s.couponId === c.id)?._sum.amount ?? 0 }))} toggle={toggleCoupon} /><Panel title={t('روابط المشاركة', 'Share links')}><ul className="divide-y">{[{ id: 's', title: t('المتجر كامل', 'Whole store'), path: `/${store.slug}`, v: null as number | null }, ...ps.map((p) => ({ id: p.id, title: p.title, path: `/product/${p.slug}`, v: p.viewsCount as number | null }))].map((x) => <li key={x.id} className="flex items-center gap-3 py-2.5"><span className="min-w-0 flex-1 truncate text-[15px] text-ink">{x.title}</span>{x.v != null && <span className="num text-[13px] text-muted">{x.v} {t('مشاهدة', 'views')}</span>}<CopyText text={env.appUrl + encodeURI(x.path)} /></li>)}</ul></Panel></div></>;
}
