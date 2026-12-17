import { recordError } from '@/lib/monitor';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { syncPayment } from '@/lib/orders';
import { sar } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { Poll } from '@/components/client';
export default async function Result({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(); const { t, locale: l } = await getT(); const id = (await params).id;
  const get = () => db.order.findFirst({ where: { id, userId: u.id }, include: { payments: true, items: true } });
  let o = await get(); if (!o) notFound();
  // عودة المتصفح لا تعني نجاح الدفع: نسأل المزود من الخادم إن لم يصل الإشعار بعد
  if (o.status === 'PENDING' && o.payments[0]?.providerRef) { await syncPayment(o.payments[0].providerRef).catch((e) => { console.error('sync', e.message); return recordError(e, '/checkout/result'); }); o = (await get())!; }
  const s = o.status === 'PENDING' ? 'wait' : ['FAILED', 'CANCELLED'].includes(o.status) ? 'bad' : 'ok';
  const I = s === 'ok' ? CircleCheck : s === 'bad' ? CircleX : LoaderCircle;
  return <div className="wrap pt-12"><div className="card mx-auto max-w-lg p-8 text-center"><I size={56} strokeWidth={1.5} className={`mx-auto ${s === 'ok' ? 'text-good' : s === 'bad' ? 'text-bad' : 'animate-spin text-primary'}`} />{s === 'wait' && <Poll />}
    <h1 className="mt-4 text-2xl">{s === 'ok' ? t('اكتمل طلبك', 'Order complete') : s === 'bad' ? t('لم تكتمل عملية الدفع', 'Payment did not go through') : t('ننتظر تأكيد الدفع', 'Waiting for confirmation')}</h1>
    <p className="mt-2 text-muted">{s === 'ok' ? t('ملفاتك محفوظة في مكتبتك وجاهزة للتحميل.', 'Your files are in your library, ready to download.') : s === 'bad' ? t('لم يُسجَّل أي مبلغ على هذا الطلب، وسلتك كما هي.', 'Nothing was charged for this order. Your cart is unchanged.') : t('قد يستغرق تأكيد البنك لحظات. لا تُعد الدفع، فهذه الصفحة تتحدث تلقائيًا.', 'The bank may take a moment. Do not pay again. This page updates itself.')}</p>
    <dl className="num mt-6 divide-y rounded-xl border text-start text-[15px]"><div className="flex justify-between px-4 py-3"><dt className="text-muted">{t('رقم الطلب', 'Order')}</dt><dd dir="ltr">{o.number}</dd></div>{o.items.map((i) => <div key={i.id} className="flex justify-between gap-4 px-4 py-3"><dt>{i.title}</dt><dd className="shrink-0">{sar(i.paid, l)}</dd></div>)}<div className="flex justify-between px-4 py-3 font-semibold"><dt>{t('الإجمالي', 'Total')}</dt><dd>{sar(o.total, l)}</dd></div></dl>
    <div className="mt-6 flex flex-wrap justify-center gap-2">{s === 'ok' ? <><Link href="/account/library" className="btn-primary">{t('افتح مكتبتي', 'Open my library')}</Link><Link href={`/account/orders/${o.id}`} className="btn-line">{t('الفاتورة', 'Invoice')}</Link></> : <Link href="/cart" className={s === 'bad' ? 'btn-primary' : 'btn-line'}>{t('العودة إلى السلة', 'Back to cart')}</Link>}</div></div></div>;
}
