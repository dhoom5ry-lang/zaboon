import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { register } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/client';
import { AuthBox } from '@/components/authbox';
import { Field, Toggle } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('إنشاء حساب', 'Create account') }; }
export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getUser()) redirect('/account'); const { t } = await getT(); const { next = '' } = await searchParams;
  return <AuthBox title={t('أنشئ حسابك', 'Create your account')} sub={t('حساب واحد للشراء والبيع.', 'One account to buy and sell.')} side={t('اشترِ مرة، وارجع إلى ملفاتك متى شئت.', 'Buy once and come back to your files any time.')}><ActionForm action={register} className="space-y-4"><input type="hidden" name="next" value={next} /><Field label={t('الاسم', 'Name')}><input className="input" name="name" autoComplete="name" /></Field><Field label={t('البريد الإلكتروني', 'Email')}><input className="input" name="email" type="email" autoComplete="email" dir="ltr" /></Field><Field label={t('كلمة المرور', 'Password')} hint={t('10 أحرف على الأقل', 'At least 10 characters')}><input className="input" name="password" type="password" autoComplete="new-password" dir="ltr" /></Field><div><Toggle name="terms" label={<>{t('أوافق على', 'I accept the')} <Link href="/page/terms" className="text-primary underline">{t('الشروط والأحكام', 'terms')}</Link> {t('و', 'and')} <Link href="/page/privacy" className="text-primary underline">{t('سياسة الخصوصية', 'privacy policy')}</Link></>} /><Toggle name="marketing" label={t('أرسلوا لي العروض على البريد (اختياري)', 'Email me offers (optional)')} /></div><Submit className="btn-primary w-full">{t('إنشاء الحساب', 'Create account')}</Submit></ActionForm><p className="mt-5 text-[15px] text-muted">{t('لديك حساب؟', 'Have an account?')} <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-primary">{t('سجّل الدخول', 'Sign in')}</Link></p></AuthBox>;
}
