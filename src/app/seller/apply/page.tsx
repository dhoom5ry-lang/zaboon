import Link from '@/components/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { env } from '@/lib/env';
import { applySeller } from '@/actions/seller';
import { ActionForm } from '@/components/client';
import { Toggle } from '@/components/ui';
import { Icon } from '@/components/icons';
import { DashShell } from '@/components/dash';
import { Confetti } from '@/components/dash-client';
import { StoreWizard } from '@/components/store-wizard';
export async function generateMetadata() { const { t } = await getT(); return { title: t('إنشاء متجر جديد', 'Create a new store'), robots: { index: false } }; }
export default async function Apply({ searchParams }: { searchParams: Promise<{ store?: string; sent?: string }> }) {
  const sp = await searchParams, q = sp.store, wanted = typeof q === 'string' ? q.trim().slice(0, 50) : '';
  const u = await requireUser(wanted ? `/seller/apply?store=${encodeURIComponent(wanted)}` : '/seller/apply'); const { t } = await getT(); const s = u.store;
  if (s?.status === 'APPROVED') redirect('/seller');
  const groups = [
    { title: t('إجراءات مطلوبة', 'Action needed'), items: [{ href: '/seller/apply', label: s?.status === 'PENDING' ? t('طلب المتجر', 'Store application') : t('إنشاء المتجر', 'Create store'), icon: 'Store', dot: s?.status !== 'PENDING' }] },
    { title: t('المنصة', 'Platform'), items: [{ href: '/market', label: t('سوق زَبون', 'ZABOON market'), icon: 'Store' }, { href: '/page/sellers', label: t('اتفاقية البائعين', 'Seller agreement'), icon: 'ScrollText' }, { href: '/page/help', label: t('مركز المساعدة', 'Help centre'), icon: 'LifeBuoy' }, { href: '/contact', label: t('تواصل معنا', 'Contact us'), icon: 'MessageCircle' }] },
  ];
  const box = (icon: string, title: string, text: string, extra?: React.ReactNode) => <div className="mx-auto max-w-[620px] pt-6"><div className="card flex flex-col items-center px-6 py-12 text-center"><span className="grid size-16 place-items-center rounded-2xl bg-primary text-white"><Icon name={icon} size={30} /></span><h1 className="mt-5 text-2xl">{title}</h1><p className="mt-2 max-w-md text-[15px] text-muted">{text}</p>{extra}</div></div>;
  let body: React.ReactNode;
  if (s?.status === 'PENDING') body = <>{sp.sent === '1' && <Confetti />}{box('Rocket', sp.sent === '1' ? t(`أحسنت! متجر «${s.name}» انشأ`, `Nice! "${s.name}" is created`) : t('طلبك قيد المراجعة', 'Your application is in review'), t('نراجع بيانات التوثيق ونشعرك فور تفعيل المتجر، وبعدها تبدأ تضيف منتجاتك وتستقبل الطلبات.', 'We are reviewing your details and will notify you once the store is active. Then you can add products and take orders.'), <ol className="mt-7 grid w-full max-w-sm gap-2 text-start text-sm">{[[t('إنشاء المتجر', 'Store created'), true], [t('مراجعة التوثيق', 'Verification review'), false], [t('إضافة المنتجات واستقبال الطلبات', 'Add products and take orders'), false]].map(([a, d], i) => <li key={i} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${d ? 'border-ok/40 bg-[#e8f8f3]' : ''}`}><span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${d ? 'bg-ok text-white' : 'bg-paper text-muted'}`}>{d ? '✓' : i + 1}</span><span className={d ? 'font-semibold text-good' : 'text-text'}>{a}</span></li>)}</ol>)}</>;
  else if (s?.status === 'SUSPENDED') body = box('ShieldCheck', t('متجرك موقوف', 'Your store is suspended'), s.rejectReason ?? '', <Link href="/account/tickets" className="btn-primary mt-6">{t('تقديم اعتراض', 'Appeal')}</Link>);
  else body = <>
    <div className="mx-auto mb-6 max-w-[620px] text-center"><h1 className="text-2xl sm:text-[30px]">{t('إنشاء متجر جديد', 'Create a new store')}</h1><p className="mt-1 text-[15px] text-muted">{t('ثلاث خطوات بسيطة ومتجرك جاهز', 'Three quick steps and your store is ready')}</p></div>
    {s?.status === 'REJECTED' && <p className="mx-auto mb-5 max-w-[620px] rounded-xl bg-[#fdecec] px-4 py-3 text-[15px] text-bad">{t('لم نقبل طلبك السابق:', 'Your previous application was declined:')} {s.rejectReason}. {t('عدّل البيانات وأعد الإرسال.', 'Edit the details and resubmit.')}</p>}
    <ActionForm action={applySeller}><StoreWizard host={new URL(env.appUrl).host} init={{ name: wanted || s?.name || '', slug: s?.slug ?? '', description: s?.description ?? '', phone: s?.phone ?? u.phone ?? '', legalName: s?.legalName ?? '', entityType: s?.entityType ?? 'individual', registrationNo: s?.registrationNo ?? '', ibanName: s?.ibanName ?? '', activities: s?.activities ?? [], logo: s?.logoFileId ?? null, accent: s?.accent ?? '#2457E6', instagram: (s?.socials as Record<string, string> | undefined)?.instagram ?? '', x: (s?.socials as Record<string, string> | undefined)?.x ?? '' }} terms={<Toggle name="terms" label={<>{t('قرأت وأوافق على', 'I have read and accept the')} <Link href="/page/sellers" className="text-primary underline">{t('اتفاقية البائعين', 'seller agreement')}</Link></>} />} /></ActionForm>
  </>;
  return <DashShell user={u} groups={groups}>{body}</DashShell>;
}
