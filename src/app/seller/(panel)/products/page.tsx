import Link from '@/components/link';
import { Plus, QrCode } from 'lucide-react';
import { db } from '@/lib/db';
import { requireSeller } from '@/lib/auth';
import { cardInclude } from '@/lib/catalog';
import { getT } from '@/lib/i18n';
import { num } from '@/lib/format';
import { orderProducts } from '@/actions/seller';
import { ActionForm, Submit } from '@/components/client';
import { Empty, PageTitle, Price, ProductArt, Status, Tag } from '@/components/ui';
export default async function Products() {
  const { store } = await requireSeller(); const { t, locale: l } = await getT();
  const ps = await db.product.findMany({ where: { storeId: store.id, status: { not: 'DELETED' } }, orderBy: [{ position: 'asc' }, { createdAt: 'desc' }], include: cardInclude });
  return <><PageTitle title={t('المنتجات', 'Products')}><Link href="/seller/products/new" className="btn-primary"><Plus size={18} />{t('إضافة منتج', 'Add product')}</Link></PageTitle>{ps.length ? <ActionForm action={orderProducts} inline><ul className="card divide-y">{ps.map((p) => <li key={p.id} className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4"><input name={`pos:${p.id}`} type="number" min={0} max={999} defaultValue={p.position} className="input num !w-16 shrink-0 !px-2 text-center max-sm:hidden" aria-label={t(`ترتيب ${p.title}`, `Order of ${p.title}`)} /><div className="aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-xl"><ProductArt p={p} /></div><div className="min-w-0 flex-1"><Link href={`/seller/products/${p.id}`} className="line-clamp-2 font-medium text-ink hover:text-primary">{p.title}</Link><div className="num mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted"><Status s={p.status} l={l} />{p.pendingChanges && <Tag tone="warn">{t('تعديلات قيد المراجعة', 'Changes in review')}</Tag>}{p.featured && <Tag tone="info">{t('مميز', 'Featured')}</Tag>}<span>{num(p.salesCount)} {t('مبيعات', 'sales')}</span><span>{num(p.viewsCount)} {t('مشاهدة', 'views')}</span></div></div><Price p={p} l={l} size="text-[15px]" /><Link href={`/seller/products/${p.id}#qr`} className="icon-btn" aria-label={t(`رمز QR لمنتج ${p.title}`, `QR code for ${p.title}`)}><QrCode size={21} /></Link></li>)}</ul><Submit className="btn-line mt-4 max-sm:hidden">{t('حفظ الترتيب', 'Save order')}</Submit></ActionForm> : <Empty icon="Package" title={t('لا منتجات بعد', 'No products yet')}><Link href="/seller/products/new" className="btn-primary">{t('إضافة أول منتج', 'Add your first product')}</Link></Empty>}</>;
}
