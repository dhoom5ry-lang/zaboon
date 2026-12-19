import Link from '@/components/link';
import { getT } from '@/lib/i18n';
import { Empty } from '@/components/ui';
import { Shell } from '@/components/shell';
export default async function NotFound() { const { t } = await getT(); return <Shell><div className="wrap pt-10"><Empty icon="Package" title={t('الصفحة غير موجودة', 'Page not found')} text={t('ربما تغيّر الرابط أو أُزيل المنتج.', 'The link may have changed or the product was removed.')}><Link href="/explore" className="btn-primary">{t('استكشف المنتجات', 'Explore products')}</Link><Link href="/market" className="btn-line">{t('الرئيسية', 'Home')}</Link></Empty></div></Shell>; }
