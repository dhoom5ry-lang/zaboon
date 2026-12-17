import Link from '@/components/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { register } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/client';
import { AuthBox } from '@/components/authbox';
import { Field, Toggle } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('إنشاء حساب', 'Create account') }; }
export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string; store?: string }> }) {
  const { next = '', store: raw } = await searchParams; const store = typeof raw === 'string' ? raw.trim().slice(0, 50) : '', carry = store ? `store=${encodeURIComponent(store)}` : `next=${encodeURIComponent(next)}`;
  if (await getUser()) redirect(store ? `/seller/apply?${carry}` : '/account'); const { t } = await getT();
  return <AuthBox title={store ? t(`«${store}» بانتظارك`, `"${store}" is waiting`) : t('أنشئ حسابك', 'Create your account')} sub={store ? t('أنشئ حسابك، ثم نكمل بيانات المتجر.', 'Create your account, then finish the store details.') : t('حساب واحد للشراء والبيع.', 'One account to buy and sell.')} side={t('اشترِ مرة، وارجع إلى ملفاتك متى شئت.', 'Buy once and come back to your files any time.')}><ActionForm action={register} className="space-y-4"><input type="hidden" name="next" value={next} />{store && <Field label={t('اسم متجرك', 'Your store name')}><input className="input" name="store" defaultValue={store} maxLength={50} /></Field>}<Field label={t('الاسم', 'Name')}><input className="input" name="name" autoComplete="name" /></Field><Field label={t('البريد الإلكتروني', 'Email')}><input className="input" name="email" type="email" autoComplete="email" dir="ltr" /></Field><Field label={t('كلمة المرور', 'Password')} hint={t('10 أحرف على الأقل', 'At least 10 characters')}><input className="input" name="password" type="password" autoComplete="new-password" dir="ltr" /></Field><div><Toggle name="terms" label={<>{t('أوافق على', 'I accept the')} <Link href="/page/terms" className="text-primary underline">{t('الشروط والأحكام', 'terms')}</Link> {t('و', 'and')} <Link href="/page/privacy" className="text-primary underline">{t('سياسة الخصوصية', 'privacy policy')}</Link></>} /><Toggle name="marketing" label={t('أرسلوا لي العروض على البريد (اختياري)', 'Email me offers (optional)')} /></div><Submit className="btn-primary w-full">{t('إنشاء الحساب', 'Create account')}</Submit></ActionForm><p className="mt-5 text-[15px] text-muted">{t('لديك حساب؟', 'Have an account?')} <Link href={`/login?${carry}`} className="font-semibold text-primary">{t('سجّل الدخول', 'Sign in')}</Link></p></AuthBox>;
}
