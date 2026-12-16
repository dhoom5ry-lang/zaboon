import { getT } from '@/lib/i18n';
import { forgot } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/client';
import { AuthBox } from '@/components/authbox';
import { Field } from '@/components/ui';
export default async function Forgot() { const { t } = await getT(); return <AuthBox title={t('استعادة كلمة المرور', 'Reset your password')} sub={t('نرسل لك رابطًا صالحًا لساعة واحدة.', 'We will email a link valid for one hour.')} side={t('حسابك محمي، واستعادته بيدك وحدك.', 'Your account is yours alone to recover.')}><ActionForm action={forgot} className="space-y-4"><Field label={t('البريد الإلكتروني', 'Email')}><input className="input" name="email" type="email" autoComplete="email" dir="ltr" /></Field><Submit className="btn-primary w-full">{t('أرسل الرابط', 'Send link')}</Submit></ActionForm></AuthBox>; }
