import { getT } from '@/lib/i18n';
import { reset } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/client';
import { AuthBox } from '@/components/authbox';
import { Field } from '@/components/ui';
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) { const { t } = await getT(); const { token = '' } = await searchParams; return <AuthBox title={t('كلمة مرور جديدة', 'New password')} side={t('سنسجّل خروجك من كل الأجهزة بعد التغيير.', 'You will be signed out everywhere after the change.')}><ActionForm action={reset} className="space-y-4"><input type="hidden" name="token" value={token} /><Field label={t('كلمة المرور الجديدة', 'New password')} hint={t('10 أحرف على الأقل', 'At least 10 characters')}><input className="input" name="password" type="password" autoComplete="new-password" dir="ltr" /></Field><Submit className="btn-primary w-full">{t('حفظ', 'Save')}</Submit></ActionForm></AuthBox>; }
