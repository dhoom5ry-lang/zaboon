import { Check } from 'lucide-react';
import { db } from '@/lib/db';
import { requireSeller } from '@/lib/auth';
import { planOf } from '@/lib/plans';
import { syncPayment } from '@/lib/orders';
import { getSettings } from '@/lib/settings';
import { getT } from '@/lib/i18n';
import { date, sar } from '@/lib/format';
import { buyPlan } from '@/actions/seller';
import { ActionForm, Submit } from '@/components/client';
import { PageTitle, Tag } from '@/components/ui';
export default async function Plan({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  let { store } = await requireSeller(); const { t, locale: l } = await getT(); const s = await getSettings(); const { payment } = await searchParams; let failed = false;
  if (payment) { const p = await db.payment.findFirst({ where: { id: payment, storeId: store.id } }); if (p?.providerRef && p.status === 'INITIATED') await syncPayment(p.providerRef).catch(() => {}); const q = p && (await db.payment.findUnique({ where: { id: p.id } })); failed = q?.status === 'FAILED'; store = (await db.store.findUniqueOrThrow({ where: { id: store.id } })) as typeof store; }
  const [cur, plans] = [await planOf(store), await db.plan.findMany({ where: { active: true }, orderBy: { position: 'asc' } })];
  return <><PageTitle title={t('الباقة', 'Plan')} sub={cur?.price ? `${t('باقتك سارية حتى', 'Active until')} ${date(store.planExpiresAt!, l)}. ${t('لا تُجدَّد تلقائيًا.', 'It does not renew automatically.')}` : t('أنت على الباقة المجانية.', 'You are on the free plan.')} />{failed && <p className="mb-4 rounded-xl bg-bad/8 px-4 py-3 text-[15px] text-bad">{t('لم يكتمل الدفع، وباقتك لم تتغير.', 'Payment did not complete. Your plan is unchanged.')}</p>}<div className="grid gap-4 md:grid-cols-3">{plans.map((p) => <article key={p.id} className={`card flex flex-col p-6 ${cur?.id === p.id ? 'border-2 !border-primary' : ''}`}><h2 className="flex items-center gap-2 text-lg">{t(p.nameAr, p.nameEn)}{cur?.id === p.id && <Tag tone="info">{t('الحالية', 'Current')}</Tag>}</h2><p className="text-[15px] text-muted">{t(p.descriptionAr, p.descriptionEn)}</p><p className="num mt-3 font-display text-2xl font-semibold text-ink">{sar(p.price, l)} <span className="font-sans text-sm font-normal text-muted">{t('/ 30 يومًا', '/ 30 days')}</span></p><ul className="mt-4 flex-1 space-y-2 text-[15px]">{[p.maxProducts ? t(`${p.maxProducts} منتجات`, `${p.maxProducts} products`) : t('منتجات غير محدودة', 'Unlimited products'), t(`عمولة ${(p.commissionBps ?? s.commissionBps) / 100}%`, `${(p.commissionBps ?? s.commissionBps) / 100}% fee`), ...(p.marketingTools ? [t('كوبونات', 'Coupons')] : []), ...(p.advancedReports ? [t('تقارير متقدمة', 'Advanced reports')] : []), ...(p.promoted ? [t('ظهور ترويجي موسوم', 'Labelled promotion')] : [])].map((x) => <li key={x} className="flex gap-2"><Check size={18} className="mt-1 shrink-0 text-primary" />{x}</li>)}</ul>{p.price > 0 && <ActionForm action={buyPlan} className="mt-5"><input type="hidden" name="id" value={p.id} /><Submit className="btn-primary w-full">{cur?.id === p.id ? t('تمديد 30 يومًا', 'Extend 30 days') : t('اشترك', 'Subscribe')}</Submit></ActionForm>}</article>)}</div></>;
}
