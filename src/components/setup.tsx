import { Check, ChevronLeft } from 'lucide-react';
import { getT } from '@/lib/i18n';
import { setupOf } from '@/lib/setup';
import type { Store } from '@/generated/prisma/client';
import Link from './link';
import { Icon } from './icons';

/** «خطوة» بصيغة العدد الصحيحة */
const stepsAr = (n: number, done = 'مكتملة') => n === 1 ? `خطوة واحدة ${done}` : n === 2 ? `خطوتان ${done === 'مكتملة' ? 'مكتملتان' : done}` : n <= 10 ? `${n} خطوات ${done}` : `${n} خطوة ${done}`;

/** قائمة تجهيز المتجر: علامة صح لكل خطوة محفوظة، والخطوة التالية مميزة */
export async function SetupList({ store, just }: { store: Store; just?: string }) {
  const { t } = await getT(); const { steps, done, next } = await setupOf(store, t);
  return (
    <section className="card overflow-hidden">
      <div className="p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3"><h2 className="text-lg">{next ? t('جهّز متجرك', 'Set up your store') : t('متجرك مكتمل', 'Your store is complete')}</h2><span className="num text-sm text-muted">{t(`${done} من ${steps.length}`, `${done} of ${steps.length}`)}</span></div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-tint" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={steps.length} aria-label={t('تقدّم التجهيز', 'Setup progress')}><div className={`h-full rounded-full ${next ? 'bg-primary' : 'bg-ok'}`} style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      </div>
      <ul className="border-t">{steps.map((x) => (
        <li key={x.key} className="border-b last:border-b-0"><Link href={x.href} data-step={x.key} data-done={x.done} className={`flex items-center gap-3.5 px-5 py-4 transition hover:bg-paper sm:px-6 ${x === next ? 'bg-tint/50' : ''}`}>
          <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${x.done ? 'bg-[#e8f8f3] text-good' : 'bg-tint text-primary'}`}><Icon name={x.icon} size={21} /></span>
          <span className="min-w-0 flex-1"><b className="block font-semibold text-ink">{x.title}</b><span className="block text-[13px] text-muted">{x.text}</span></span>
          {x.done ? <span className={`grid size-7 shrink-0 place-items-center rounded-full bg-ok text-white ${just === x.key ? 'pop' : ''}`} aria-label={t('مكتملة', 'Done')}><Check size={17} strokeWidth={3} /></span> : x === next ? <span className="btn-primary btn-sm shrink-0">{t('ابدأ', 'Start')}</span> : <ChevronLeft size={19} className="shrink-0 text-muted ltr:rotate-180" />}
        </Link></li>))}</ul>
    </section>
  );
}

/** بطاقة «أكمل إعداد متجرك» في الرئيسية بتصميم رمز: نسبة دائرية، الخطوات الباقية، والمكتملة مطوية */
export async function SetupCard({ store }: { store: Store }) {
  const { t } = await getT(); const { steps, done } = await setupOf(store, t);
  const left = steps.filter((x) => !x.done), finished = steps.filter((x) => x.done), pct = Math.round((done / steps.length) * 100);
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-center gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-white"><Icon name="Award" size={22} /></span>
        <div className="min-w-0 flex-1"><h2 className="text-lg">{t('أكمل إعداد متجرك', 'Finish setting up your store')}</h2><p className="num text-[13px] text-muted">{t(`${done} من ${steps.length} خطوات مكتملة`, `${done} of ${steps.length} steps done`)}</p></div>
        <div className="ring-meter num size-14 shrink-0" style={{ '--p': pct } as React.CSSProperties} role="img" aria-label={`${pct}%`}><span className="text-[13px] font-bold text-ink">{pct}%</span></div>
      </div>
      <ul className="mt-5 space-y-1">{left.map((x, i) => (
        <li key={x.key}><Link href={x.href} data-step={x.key} className="group flex items-center gap-3.5 rounded-xl px-2 py-3 transition hover:bg-paper">
          <span className="min-w-0 flex-1"><b className="block text-[15px] font-semibold text-ink">{x.title}</b><span className="block text-[13px] text-muted">{x.text}</span></span>
          {i === 0 && <span className="btn-primary btn-sm shrink-0 max-sm:hidden">{t('ابدأ', 'Start')}</span>}
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tint text-primary transition group-hover:bg-primary group-hover:text-white"><Icon name={x.icon} size={19} /></span>
        </Link></li>))}</ul>
      {finished.length > 0 && <details className="group mt-3 rounded-xl bg-[#e8f8f3]"><summary className="flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-good"><span className="grid size-5 place-items-center rounded-full bg-ok text-white"><Check size={13} strokeWidth={3} /></span>{t(stepsAr(finished.length), `${finished.length} steps done`)}<ChevronLeft size={17} className="ms-auto -rotate-90 transition group-open:rotate-90" /></summary>
        <ul className="px-4 pb-3">{finished.map((x) => <li key={x.key}><Link href={x.href} className="flex min-h-9 items-center gap-2 text-sm text-text hover:text-ink"><Check size={15} className="text-good" />{x.title}</Link></li>)}</ul></details>}
      {left.length > 0 && <p className="mt-4 rounded-xl border border-dashed px-4 py-3 text-center text-sm text-muted">{t('أحسنت! كمّل الخطوات الباقية لإطلاق متجرك.', 'Nice work! Finish the remaining steps to launch your store.')}</p>}
    </section>
  );
}
