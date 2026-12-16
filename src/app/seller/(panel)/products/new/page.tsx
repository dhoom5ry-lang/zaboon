import { requireSeller } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { ProductForm } from '@/components/product-form';
import { PageTitle } from '@/components/ui';
export default async function New() { const { store } = await requireSeller(); const { t } = await getT(); return <><PageTitle title={t('منتج جديد', 'New product')} sub={t('احفظ البيانات أولًا، ثم ارفع الصور والملفات وأرسله للمراجعة.', 'Save the details, then upload images and files and submit.')} /><ProductForm storeId={store.id} /></>; }
