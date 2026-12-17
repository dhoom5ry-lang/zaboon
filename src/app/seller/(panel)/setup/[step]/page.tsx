import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { env } from '@/lib/env';
import { requireSeller } from '@/lib/auth';
import { commissionFor } from '@/lib/orders';
import { planOf } from '@/lib/plans';
import { getSettings } from '@/lib/settings';
import { getT } from '@/lib/i18n';
import { saveSetup } from '@/actions/seller';
import { ActionForm, CopyText, ShareButton, Submit } from '@/components/client';
import { bankName, bankOfIban } from '@/lib/banks';
import { decrypt } from '@/lib/crypto';
import { BankFields } from '@/components/bank-fields';
import { GatewayChoice } from '@/components/gateway-choice';
import { StoreDesigner } from '@/components/store-designer';
import { StoreLinkField } from '@/components/store-link';
import { Field, PageTitle } from '@/components/ui';
export default async function Step({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params; const { store: s } = await requireSeller(); const { t, locale: l } = await getT(); const set = await getSettings(), so = s.socials as Record<string, string>, host = new URL(env.appUrl).host, url = `${env.appUrl}/${encodeURIComponent(s.slug)}`, fee = commissionFor({ planExpiresAt: s.planExpiresAt, plan: await planOf(s) }, set.commissionBps) / 100;
  const V: Record<string, { title: string; sub: string; body: React.ReactNode; save?: string }> = {
    look: { title: t('واجهة المتجر', 'Storefront'), sub: t('اختر الشعار واللون، وشوف المعاينة تتغير قبل الحفظ.', 'Pick a logo and colour. The preview updates before you save.'), body: <StoreDesigner name={s.name} text={s.description} logo={s.logoFileId} cover={s.coverFileId} accent={s.accent} /> },
    about: { title: t('التعريف بالمتجر', 'About your store'), sub: t('وصف واضح يخلي الزبون يعرف وش تبيع ويثق فيك.', 'A clear description tells buyers what you sell.'), body: <div className="grid gap-4"><Field label={t('اسم المتجر', 'Store name')}><input className="input" name="name" defaultValue={s.name} /></Field><Field label={t('وصف المتجر', 'Description')} hint={t('20 حرفًا على الأقل. مثال: قوالب عروض وجداول جاهزة لأصحاب المشاريع الصغيرة.', 'At least 20 characters. Example: ready-made slides and sheets for small businesses.')}><textarea className="input min-h-28" name="description" defaultValue={s.description} maxLength={600} /></Field><p className="label !mb-0">{t('حسابات التواصل (اختيارية)', 'Social accounts (optional)')}</p><div className="grid gap-4 sm:grid-cols-2">{[['x', 'X'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['behance', 'Behance']].map(([k, n]) => <Field key={k} label={n}><input className="input" name={k} defaultValue={so[k] ?? ''} dir="ltr" placeholder="username" autoCapitalize="none" /></Field>)}</div></div> },
    link: { title: t('رابط المتجر', 'Store link'), sub: t('اختر اسمًا قصيرًا يسهل حفظه. إذا غيّرته، الرابط القديم ينقل الزبون إلى الجديد.', 'Pick something short. If you change it, the old link forwards to the new one.'), body: <StoreLinkField slug={s.slug} host={host} /> },
    gateway: { title: t('بوابة الدفع', 'Payment gateway'), sub: t('اختر كيف تصلك فلوس زبائنك. تقدر تغيّرها في أي وقت.', 'Choose how you get paid. You can change it any time.'), body: <GatewayChoice own={s.payEnabled || !(s.setup as Record<string, boolean>).gateway} pub={s.payPublic} live={s.payLive} fee={fee} hold={set.payoutHoldDays} sandbox={env.paymentProvider === 'sandbox'} /> },
    payout: { title: t('حساب سحب الأرباح', 'Withdrawal account'), sub: t('رصيد محفظتك في زَبون يتحوّل إلى هذا الحساب عند السحب.', 'Your ZABOON wallet balance is sent to this account.'), save: t('تأكيد', 'Confirm'), body: <div className="grid gap-5"><dl className="num divide-y rounded-xl bg-paper px-4 text-[15px]">{[[t('البنك', 'Bank'), bankName(s.bank ?? bankOfIban(decrypt(s.ibanEncrypted)), l)], [t('الآيبان', 'IBAN'), <span key="i" dir="ltr">•••• {s.ibanLast4}</span>], [t('باسم', 'Account holder'), s.ibanName]].map(([k, v], i) => <div key={i} className="flex justify-between gap-4 py-3"><dt className="text-muted">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>)}</dl>
      <details className="rounded-xl border"><summary className="px-4 py-3 text-[15px] font-semibold text-primary">{t('تغيير الحساب البنكي', 'Change bank account')}</summary><div className="border-t p-4"><BankFields /></div></details></div> },
    share: { title: t('شارك متجرك', 'Share your store'), sub: t('ضع الرابط في حساباتك، وتشوف من وين جاك الزبون في لوحتك.', 'Add it to your profiles. Your dashboard shows where buyers come from.'), save: t('تم، أضفت الرابط', 'Done, I shared it'), body: <div className="grid gap-4"><p className="rounded-xl bg-paper p-4"><b dir="ltr" className="block text-center text-lg break-all text-ink">{host}/{s.slug}</b></p><div className="flex flex-wrap gap-2"><CopyText text={url} /><ShareButton title={s.name} url={url} className="btn-soft btn-sm" /><Link href={`/${s.slug}`} className="btn-line btn-sm">{t('عرض المتجر', 'View store')}</Link></div><div><p className="label">{t('روابط جاهزة لكل منصة', 'A link for each platform')}</p><ul className="divide-y rounded-xl border">{[['instagram', t('إنستقرام', 'Instagram')], ['tiktok', t('تيك توك', 'TikTok')], ['snapchat', t('سناب شات', 'Snapchat')], ['whatsapp', t('واتساب', 'WhatsApp')]].map(([k, n]) => <li key={k} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[15px]">{n}<CopyText text={`${url}?utm_source=${k}`} /></li>)}</ul></div></div> },
  };
  const v = V[step]; if (!v) notFound();
  return <div className={step === 'look' ? 'max-w-4xl' : 'max-w-2xl'}><Link href="/seller/setup" className="mb-3 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary"><ChevronRight size={17} className="ltr:rotate-180" />{t('خطوات التجهيز', 'Setup steps')}</Link><PageTitle title={v.title} sub={v.sub} /><ActionForm action={saveSetup} className="card p-5 sm:p-6"><input type="hidden" name="step" value={step} />{v.body}<Submit className="btn-primary mt-6 w-full sm:w-auto">{v.save ?? t('حفظ', 'Save')}</Submit></ActionForm></div>;
}
