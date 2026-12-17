import { BANKS } from '@/lib/banks';
import { getT } from '@/lib/i18n';
import { Field } from './ui';

/** البنك والآيبان والاسم وكلمة المرور. تُستخدم في السحب وفي إعداد حساب المتجر */
export async function BankFields({ bank }: { bank?: string | null }) {
  const { t, locale: l } = await getT();
  return <div className="grid gap-4 sm:grid-cols-2">
    <Field label={t('البنك', 'Bank')}><select className="input" name="bank" defaultValue={bank ?? ''}><option value="">{t('اختر البنك', 'Choose a bank')}</option>{Object.entries(BANKS).map(([k, b]) => <option key={k} value={k}>{b[l]}</option>)}</select></Field>
    <Field label={t('اسم صاحب الحساب', 'Account holder')} hint={t('كما هو مسجل في البنك', 'As registered with the bank')}><input className="input" name="ibanName" /></Field>
    <Field className="sm:col-span-2" label={t('رقم الآيبان', 'IBAN')}><input className="input num" name="iban" dir="ltr" placeholder="SA00 0000 0000 0000 0000 0000" autoComplete="off" /></Field>
    <Field className="sm:col-span-2" label={t('كلمة مرور حسابك في زَبون', 'Your ZABOON password')} hint={t('نطلبها لحماية أرباحك', 'Asked to protect your earnings')}><input className="input" type="password" name="password" autoComplete="current-password" /></Field>
  </div>;
}
