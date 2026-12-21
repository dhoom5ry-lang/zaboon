import Link from '@/components/link';
import { requireUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { smsReady } from '@/lib/env';
import { sendPhoneCode, verifyPhoneCode } from '@/actions/phone';
import { ActionForm, Submit } from '@/components/client';
import { FieldError } from '@/components/field-error';
import { Smartphone } from 'lucide-react';
export async function generateMetadata() { const { t } = await getT(); return { title: t('رقم الجوال', 'Mobile number'), robots: { index: false } }; }
/** تسجيل رقم الجوال قبل الشراء: رقم ← رمز SMS ← يرجع لسلته */
export default async function Phone({ searchParams }: { searchParams: Promise<{ step?: string; p?: string; next?: string; dev?: string }> }) {
  const sp = await searchParams, u = await requireUser('/account/phone'); const { t } = await getT();
  const next = sp.next && /^\/(?!\/)/.test(sp.next) ? sp.next : '/cart', code = sp.step === 'code' && /^5\d{8}$/.test(sp.p ?? '');
  const box = 'flex overflow-hidden rounded-xl border border-[#D9C6B5] bg-white focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15';
  return <div className="mx-auto max-w-md py-4">
    <div className="card p-6 sm:p-8">
      <span className="grid size-14 place-items-center rounded-2xl bg-tint text-primary"><Smartphone size={26} /></span>
      {!code ? <>
        <h1 className="mt-5 text-2xl">{t('سجّل رقم جوالك', 'Add your mobile number')}</h1>
        <p className="mt-1.5 text-[15px] text-muted">{smsReady() ? t('نرسل لك رمز تحقق برسالة نصية. لازم يكون رقمك مسجّل قبل أي شراء.', 'We text you a code. A number is required before buying.') : t('لازم يكون رقم جوالك مسجّل قبل أي شراء.', 'A mobile number is required before buying.')}</p>
        <ActionForm action={sendPhoneCode} className="mt-6 space-y-4"><input type="hidden" name="next" value={next} />
          <label className="block"><span className="label">{t('رقم الجوال', 'Mobile number')}</span><span className={box} dir="ltr"><span className="grid shrink-0 place-items-center bg-paper px-3 text-sm font-medium text-ink">🇸🇦 +966</span><input className="min-h-12 min-w-0 flex-1 bg-transparent px-3 text-[17px] tracking-wide outline-none" name="phone" defaultValue={u.phone?.replace(/^\+?966/, '') ?? ''} inputMode="tel" autoComplete="tel-national" placeholder="5XXXXXXXX" maxLength={10} autoFocus /></span><FieldError /></label>
          <Submit className="btn-primary w-full">{smsReady() ? t('أرسل الرمز', 'Send code') : t('حفظ ومتابعة', 'Save and continue')}</Submit>
        </ActionForm>
      </> : <>
        <h1 className="mt-5 text-2xl">{t('اكتب الرمز', 'Enter the code')}</h1>
        <p className="mt-1.5 text-[15px] text-muted">{t('أرسلنا رمز من 6 أرقام إلى', 'We sent a 6-digit code to')} <b dir="ltr" className="text-ink">+966 {sp.p}</b></p>
        {sp.dev && <p className="mt-3 rounded-xl bg-[#fff4e0] px-3 py-2 text-sm text-warn">{t('وضع التجربة، الرمز:', 'Test mode, code:')} <b dir="ltr">{sp.dev}</b></p>}
        <ActionForm action={verifyPhoneCode} className="mt-6 space-y-4"><input type="hidden" name="next" value={next} /><input type="hidden" name="phone" value={sp.p} />
          <label className="block"><span className="sr-only">{t('الرمز', 'Code')}</span><input className="input min-h-14 text-center text-2xl tracking-[.5em]" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" dir="ltr" autoFocus /><FieldError /></label>
          <Submit className="btn-primary w-full">{t('تأكيد', 'Confirm')}</Submit>
        </ActionForm>
        <Link href={`/account/phone?next=${encodeURIComponent(next)}`} className="mt-4 block text-center text-sm text-muted underline underline-offset-4">{t('غيّر الرقم أو أرسل رمز جديد', 'Change number or resend')}</Link>
      </>}
    </div>
  </div>;
}
