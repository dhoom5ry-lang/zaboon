import { getUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { getT } from '@/lib/i18n';
import { openTicket } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/client';
import { Field, PageTitle } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('تواصل معنا', 'Contact us') }; }
export default async function Contact() {
  const { t } = await getT(); const u = await getUser(); const s = await getSettings();
  return <div className="wrap max-w-2xl pt-8"><PageTitle title={t('تواصل معنا', 'Contact us')} sub={t('اكتب لنا وسنفتح لك تذكرة نتابعها حتى تُحل.', 'Write to us and we will follow it through.')} /><ActionForm action={openTicket} reset className="card space-y-5 p-6">{!u && <Field label={t('البريد الإلكتروني', 'Email')}><input className="input" name="email" type="email" autoComplete="email" dir="ltr" /></Field>}<Field label={t('الموضوع', 'Subject')}><input className="input" name="subject" maxLength={120} /></Field><Field label={t('الرسالة', 'Message')}><textarea className="input min-h-40" name="body" maxLength={4000} /></Field><Submit>{t('إرسال', 'Send')}</Submit></ActionForm>{s.supportEmail && <p className="mt-4 text-[15px] text-muted">{t('أو راسلنا على', 'Or email')} <a className="text-primary" href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a></p>}</div>;
}
