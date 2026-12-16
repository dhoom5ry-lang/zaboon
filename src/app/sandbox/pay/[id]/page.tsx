import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { requireUser } from '@/lib/auth';
import { sar } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { sandboxPay } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/client';
export default async function Sandbox({ params }: { params: Promise<{ id: string }> }) {
  if (env.paymentProvider !== 'sandbox') notFound();
  const u = await requireUser(); const { t, locale: l } = await getT();
  const p = await db.payment.findUnique({ where: { id: (await params).id }, include: { order: true } });
  if (!p || p.provider !== 'sandbox' || (p.order ? p.order.userId !== u.id : p.storeId !== u.store?.id)) notFound();
  if (p.status === 'PAID') redirect(p.orderId ? `/checkout/result/${p.orderId}` : '/seller/plan');
  return <div className="wrap pt-12"><div className="card mx-auto max-w-md p-7"><p className="rounded-xl bg-[#fdf1dc] px-4 py-3 text-sm text-warn">{t('بوابة اختبار. لا تُطلب بيانات بطاقة ولا يُسحب أي مبلغ.', 'Sandbox. No card details are requested and no money is taken.')}</p><p className="mt-6 text-muted">{p.order ? `${t('طلب', 'Order')} ${p.order.number}` : t('اشتراك باقة', 'Plan subscription')}</p><p className="num font-display text-4xl font-semibold text-ink">{sar(p.amount, l)}</p>
    <ActionForm action={sandboxPay} className="mt-6"><input type="hidden" name="id" value={p.id} /><fieldset className="grid grid-cols-2 gap-2"><legend className="label">{t('وسيلة الدفع', 'Method')}</legend>{[['mada', t('مدى', 'mada')], ['applepay', 'Apple Pay'], ['visa', 'Visa'], ['stcpay', 'STC Pay']].map(([k, v], i) => <label key={k} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 text-[15px] has-checked:border-primary has-checked:bg-tint"><input type="radio" name="method" value={k} defaultChecked={!i} className="accent-[var(--color-primary)]" />{v}</label>)}</fieldset><div className="mt-5 grid gap-2"><Submit name="outcome" value="paid">{t('محاكاة دفع ناجح', 'Simulate success')}</Submit><Submit className="btn-line" name="outcome" value="failed">{t('محاكاة رفض البنك', 'Simulate decline')}</Submit></div></ActionForm></div></div>;
}
