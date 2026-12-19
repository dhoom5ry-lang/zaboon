import { getUser } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { reportProduct } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/client';
import { Field, PageTitle } from '@/components/ui';
export async function generateMetadata() { const { t } = await getT(); return { title: t('الإبلاغ عن منتج مخالف', 'Report a product') }; }
export default async function Report({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { t } = await getT(); const u = await getUser(); const { product } = await searchParams;
  const rs = [t('انتهاك حقوق نشر أو علامة', 'Copyright or trademark'), t('مضلل أو مخالف للوصف', 'Misleading'), t('محتوى مخالف للأنظمة', 'Unlawful content'), t('ملف ضار', 'Harmful file'), t('سبب آخر', 'Other')];
  return <div className="wrap max-w-2xl pt-8"><PageTitle title={t('الإبلاغ عن منتج مخالف', 'Report a product')} sub={t('نراجع كل بلاغ ونخبرك بالنتيجة على بريدك.', 'We review every report and email you the outcome.')} /><ActionForm action={reportProduct} reset className="card space-y-5 p-6"><Field label={t('رابط المنتج', 'Product link')}><input className="input" name="product" defaultValue={product} /></Field><Field label={t('سبب البلاغ', 'Reason')}><select className="input" name="reason">{rs.map((r) => <option key={r}>{r}</option>)}</select></Field><Field label={t('التفاصيل', 'Details')} hint={t('لحقوق النشر: اذكر العمل الأصلي وما يثبت ملكيتك له.', 'For copyright: name the original work and your proof of ownership.')}><textarea className="input min-h-36" name="details" /></Field><Field label={t('بريدك الإلكتروني', 'Your email')}><input className="input" name="email" type="email" defaultValue={u?.email} dir="ltr" /></Field><Submit>{t('إرسال البلاغ', 'Send report')}</Submit></ActionForm></div>;
}
