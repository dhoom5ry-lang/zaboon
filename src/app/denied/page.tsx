import Link from '@/components/link';
import { getT } from '@/lib/i18n';
import { Empty } from '@/components/ui';
export default async function Denied() { const { t } = await getT(); return <div className="wrap pt-10"><Empty icon="ShieldCheck" title={t('لا تملك صلاحية هذه الصفحة', 'You do not have access')} text={t('إن كنت تظن أن هذا خطأ فاطلب الصلاحية من مدير المنصة.', 'If this looks wrong, ask the platform admin.')}><Link href="/market" className="btn-primary">{t('الرئيسية', 'Home')}</Link></Empty></div>; }
