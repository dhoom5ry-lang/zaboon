import Link from '@/components/link';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { login } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/client';
import { AuthBox } from '@/components/authbox';
import { Field } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('تسجيل الدخول', 'Sign in') }; }
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; store?: string }> }) {
  const { next = '', reset, store: raw } = await searchParams; const store = typeof raw === 'string' ? raw.trim().slice(0, 50) : '';
  if (await getUser()) redirect(store ? `/seller/apply?store=${encodeURIComponent(store)}` : '/account'); const { t } = await getT();
  return <AuthBox title={t('أهلًا بعودتك', 'Welcome back')} sub={reset ? t('تغيّرت كلمة المرور. سجّل الدخول بها.', 'Password changed. Sign in with it.') : undefined} side={t('كل مشترياتك الرقمية في مكتبة واحدة.', 'All your digital purchases in one library.')}><ActionForm action={login} className="space-y-4"><input type="hidden" name="next" value={next} /><input type="hidden" name="store" value={store} /><Field label={t('البريد الإلكتروني', 'Email')}><input className="input" name="email" type="email" autoComplete="email" dir="ltr" /></Field><Field label={t('كلمة المرور', 'Password')}><input className="input" name="password" type="password" autoComplete="current-password" dir="ltr" /></Field><Submit className="btn-primary w-full">{t('تسجيل الدخول', 'Sign in')}</Submit></ActionForm><div className="mt-5 flex flex-wrap justify-between gap-3 text-[15px]"><Link href={`/register?${store ? `store=${encodeURIComponent(store)}` : `next=${encodeURIComponent(next)}`}`} className="font-semibold text-primary">{t('إنشاء حساب جديد', 'Create an account')}</Link><Link href="/forgot" className="text-muted hover:text-primary">{t('نسيت كلمة المرور؟', 'Forgot password?')}</Link></div></AuthBox>;
}
