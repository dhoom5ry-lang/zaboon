import { Check, ChevronLeft } from 'lucide-react';
import { getT } from '@/lib/i18n';
import { setupOf } from '@/lib/setup';
import type { Store } from '@/generated/prisma/client';
import Link from './link';
import { Icon } from './icons';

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
