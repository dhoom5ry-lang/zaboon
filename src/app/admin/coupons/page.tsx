import { db } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { saveAdminCoupon } from '@/actions/admin';
import { CouponForm, CouponTable } from '@/components/coupons';
import { PageTitle } from '@/components/ui';
export default async function C() { await requirePerm('coupons'); const { t } = await getT(); const [cs, sums] = await Promise.all([db.coupon.findMany({ where: { storeId: null }, orderBy: { createdAt: 'desc' }, take: 200 }), db.couponRedemption.groupBy({ by: ['couponId'], _sum: { amount: true } })]); return <><PageTitle title={t('كوبونات المنصة', 'Platform coupons')} sub={t('خصمها تتحمله المنصة من عمولتها، ولا ينقص مستحقات البائع.', 'The platform absorbs these. Sellers still receive their full net.')} /><div className="grid gap-5"><CouponForm action={saveAdminCoupon} /><CouponTable cs={cs.map((c) => ({ ...c, _sum: sums.find((s) => s.couponId === c.id)?._sum.amount ?? 0 }))} toggle={saveAdminCoupon} /></div></>; }
