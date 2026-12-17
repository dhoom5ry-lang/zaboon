import Link from '@/components/link';
import { CircleCheck } from 'lucide-react';
import { requireSeller } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { setupOf } from '@/lib/setup';
import { SetupList } from '@/components/setup';
import { PageTitle } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('جهّز متجرك', 'Set up your store') }; }
export default async function Setup({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { store } = await requireSeller(); const { t } = await getT(); const q = (await searchParams).done, { steps, next } = await setupOf(store, t), just = steps.find((x) => x.key === q && x.done);
  return <div className="max-w-2xl"><PageTitle title={t('تجهيز المتجر', 'Store setup')} sub={next ? t('احفظ كل خطوة وتظهر علامة الصح بجانبها. تقدر ترجع لأي خطوة وتعدّلها.', 'Save each step to tick it off. You can return to any of them.') : t('كل الخطوات مكتملة. متجرك جاهز لاستقبال الزبائن.', 'Every step is done. Your store is ready.')}>{!next && <Link href={`/${store.slug}`} className="btn-line">{t('عرض المتجر', 'View store')}</Link>}</PageTitle>
    {just && <p role="status" className="rise mb-4 flex items-center gap-2.5 rounded-xl bg-[#e8f8f3] px-4 py-3 text-[15px] font-medium text-good"><CircleCheck size={20} />{t(`حُفظت خطوة «${just.title}»`, `"${just.title}" saved`)}</p>}
    <SetupList store={store} just={just?.key} /></div>;
}
