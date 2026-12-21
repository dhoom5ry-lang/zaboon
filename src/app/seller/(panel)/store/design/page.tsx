import Link from '@/components/link';
import { requireSeller } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { readPage } from '@/lib/store-page';
import { saveStorePage } from '@/actions/seller';
import { ActionForm } from '@/components/client';
import { PageTitle } from '@/components/ui';
import { StoreBuilder } from '@/components/store-builder';
export async function generateMetadata() { const { t } = await getT(); return { title: t('تصميم المتجر', 'Store design') }; }
export default async function Design() {
  const { store: s } = await requireSeller(); const { t } = await getT();
  return <><PageTitle title={t('تصميم المتجر', 'Store design')} sub={t('رتّب صفحة متجرك على ذوقك: نصوص، خلفية، وبانرات في أي مكان.', 'Arrange your store page: texts, background and banners anywhere.')}><Link href={`/${s.slug}`} target="_blank" className="btn-line btn-sm">{t('افتح متجري', 'Open my store')}</Link></PageTitle>
    <ActionForm action={saveStorePage}><StoreBuilder initial={readPage(s.page)} accent={s.accent} cover={s.coverFileId} name={s.name} logo={s.logoFileId} /></ActionForm></>;
}
