import Link from '@/components/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { env } from '@/lib/env';
import { StoreNameFields } from '@/components/store-link';
import { applySeller } from '@/actions/seller';
import { ActionForm, Submit } from '@/components/client';
import { Empty, Field, PageTitle, Toggle } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('طلب فتح متجر', 'Open a store') }; }
export default async function Apply({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const q = (await searchParams).store, wanted = typeof q === 'string' ? q.trim().slice(0, 50) : '';
  const u = await requireUser(wanted ? `/seller/apply?store=${encodeURIComponent(wanted)}` : '/seller/apply'); const { t } = await getT(); const s = u.store;
  if (s?.status === 'APPROVED') redirect('/seller');
  if (s?.status === 'PENDING') return <div className="wrap pt-10"><Empty icon="ClipboardList" title={t('طلبك قيد المراجعة', 'Your application is in review')} text={t(`سنشعرك فور البت في طلب «${s.name}».`, `We will notify you when "${s.name}" is decided.`)} /></div>;
  if (s?.status === 'SUSPENDED') return <div className="wrap pt-10"><Empty icon="ShieldCheck" title={t('متجرك موقوف', 'Your store is suspended')} text={s.rejectReason ?? ''}><Link href="/account/tickets" className="btn-primary">{t('تقديم اعتراض', 'Appeal')}</Link></Empty></div>;
  return <div className="wrap max-w-3xl pt-8"><PageTitle title={t('افتح متجرك في زَبون', 'Open your ZABOON store')} sub={`${u.name} · ${u.email}`} />{s?.status === 'REJECTED' && <p className="mb-5 rounded-xl bg-bad/8 px-4 py-3 text-[15px] text-bad">{t('لم نقبل طلبك السابق:', 'Your previous application was declined:')} {s.rejectReason}. {t('عدّل البيانات وأعد الإرسال.', 'Edit the details and resubmit.')}</p>}
    <ActionForm action={applySeller} className="card space-y-8 p-6 sm:p-8">
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-4 font-display text-lg font-semibold text-ink">{t('المتجر', 'Store')}</legend><StoreNameFields name={wanted || s?.name || ''} slug={s?.slug ?? ''} host={new URL(env.appUrl).host} /><Field className="sm:col-span-2" label={t('ماذا ستبيع؟', 'What will you sell?')}><textarea className="input min-h-24" name="description" defaultValue={s?.description} maxLength={600} /></Field></fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-4 font-display text-lg font-semibold text-ink">{t('التحقق', 'Verification')}</legend><Field label={t('صفة البائع', 'Seller type')}><select className="input" name="entityType" defaultValue={s?.entityType}><option value="individual">{t('فرد', 'Individual')}</option><option value="freelance">{t('عمل حر بوثيقة', 'Freelancer')}</option><option value="company">{t('منشأة بسجل تجاري', 'Registered business')}</option></select></Field><Field label={t('رقم السجل أو الوثيقة', 'Registration number')} hint={t('مطلوب للمنشآت والعمل الحر', 'Required for businesses and freelancers')}><input className="input" name="registrationNo" defaultValue={s?.registrationNo ?? ''} dir="ltr" /></Field><Field label={t('الاسم النظامي الكامل', 'Full legal name')}><input className="input" name="legalName" defaultValue={s?.legalName} /></Field><Field label={t('الجوال', 'Phone')}><input className="input" name="phone" defaultValue={s?.phone ?? u.phone ?? ''} dir="ltr" inputMode="tel" /></Field></fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-4 font-display text-lg font-semibold text-ink">{t('استلام المستحقات', 'Payouts')}</legend><Field label={t('رقم الآيبان', 'IBAN')} hint={t('يُخزَّن مشفّرًا', 'Stored encrypted')}><input className="input num" name="iban" dir="ltr" placeholder="SA00 0000 0000 0000 0000 0000" /></Field><Field label={t('اسم صاحب الحساب', 'Account holder')}><input className="input" name="ibanName" defaultValue={s?.ibanName} /></Field></fieldset>
      <div><Toggle name="terms" label={<>{t('قرأت وأوافق على', 'I have read and accept the')} <Link href="/page/sellers" className="text-primary underline">{t('اتفاقية البائعين', 'seller agreement')}</Link></>} /><Submit className="btn-primary mt-3">{t('إرسال الطلب', 'Submit application')}</Submit></div>
    </ActionForm></div>;
}
