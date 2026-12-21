import Link from '@/components/link';
import { needsPhone } from '@/lib/sms';
import { LockKeyhole, Trash2 } from 'lucide-react';
import { cartKey, getUser } from '@/lib/auth';
import { randomToken } from '@/lib/crypto';
import { env } from '@/lib/env';
import { cartProducts, payGroups, quote } from '@/lib/orders';
import { count, currentPrice, sar } from '@/lib/format';
import { getT } from '@/lib/i18n';
import { applyCoupon, cartRemove, placeOrder } from '@/actions/shop';
import { ActionForm, Submit } from '@/components/client';
import { Empty, PageTitle, Panel, ProductArt, titleOf } from '@/components/ui';
import { LICENSES } from '@/lib/licenses';
export async function generateMetadata() { const { t } = await getT(); return { title: t('سلة المشتريات', 'Cart') }; }
export default async function Cart({ searchParams }: { searchParams: Promise<{ coupon?: string }> }) {
  const { t, locale: l } = await getT(); const u = await getUser(); const { coupon } = await searchParams;
  const ps = await cartProducts(await cartKey());
  if (!ps.length) return <div className="wrap pt-8"><PageTitle title={t('سلة المشتريات', 'Cart')} /><Empty icon="ShoppingBag" title={t('سلتك فارغة', 'Your cart is empty')} text={t('أضف ما يعجبك وأتمّ شراء عدة منتجات من متاجر مختلفة في عملية واحدة.', 'Add products from any store and pay for them together.')}><Link href="/explore" className="btn-primary">{t('استكشف المنتجات', 'Explore products')}</Link></Empty></div>;
  const groups = payGroups(ps);
  return (
    <div className="wrap pt-8"><PageTitle title={t('سلة المشتريات', 'Cart')} sub={count(ps.length, l, ['منتج واحد', 'منتجان', 'منتجات', 'منتجًا'], ['product', 'products'])} />
      {groups.length > 1 && <p className="mb-5 rounded-xl bg-tint px-4 py-3 text-[15px] text-ink">{t('في سلتك متاجر تستقبل الدفع مباشرة، لذلك تدفع لكل متجر وحده. الباقي يبقى محفوظًا في سلتك.', 'Some stores take payment directly, so you pay each one separately. The rest stays in your cart.')}</p>}
      <div className="grid gap-12">{groups.map((g) => <Group key={g.payee} payee={g.payee} ps={g.products} coupon={coupon} u={u} many={groups.length > 1} />)}</div>
    </div>
  );
}
async function Group({ ps, payee, coupon, u, many }: { ps: Awaited<ReturnType<typeof cartProducts>>; payee: string; coupon?: string; u: Awaited<ReturnType<typeof getUser>>; many: boolean }) {
  const { t, locale: l } = await getT(); const own = payee !== 'platform', q = await quote(ps, coupon ?? null, u?.id ?? null), test = own ? !ps[0].store.payLive : env.paymentProvider === 'sandbox';
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_390px]">
      <ul className="card divide-y self-start">{ps.map((p) => { const c = currentPrice(p), line = q.lines.find((x) => x.product.id === p.id)!; return <li key={p.id} className="flex gap-4 p-4"><Link href={`/product/${p.slug}`} className="aspect-[4/3] w-24 shrink-0 self-start overflow-hidden rounded-xl sm:w-32"><ProductArt p={p as never} /></Link><div className="min-w-0 flex-1"><h2 className="text-[15px] sm:text-base"><Link href={`/product/${p.slug}`}>{titleOf(p, l)}</Link></h2><p className="text-[13px] text-muted">{p.store.name} · {t(LICENSES[p.license][0], LICENSES[p.license][1])}</p><div className="num mt-2 flex flex-wrap items-baseline gap-2"><b className="font-display text-ink">{c.price ? sar(c.price, l) : t('مجاني', 'Free')}</b>{c.was != null && <s className="text-[13px] text-muted">{sar(c.was, l)}</s>}{line.discount > 0 && <span className="text-[13px] text-good">−{sar(line.discount, l)}</span>}</div></div><ActionForm action={cartRemove} inline><input type="hidden" name="id" value={p.id} /><Submit className="icon-btn !text-muted hover:!text-bad" aria-label={t(`إزالة ${p.title}`, `Remove ${p.title}`)}><Trash2 size={18} /></Submit></ActionForm></li>; })}</ul>
      <Panel title={many && own ? ps[0].store.name : t('ملخص الطلب', 'Order summary')} className="self-start lg:sticky lg:top-36">
        <ActionForm action={applyCoupon} className="mb-5"><div className="flex gap-2"><input name="code" defaultValue={q.coupon?.code} className="input uppercase" placeholder={t('كوبون الخصم', 'Coupon')} aria-label={t('كوبون الخصم', 'Coupon')} dir="ltr" /><Submit className="btn-line">{t('تطبيق', 'Apply')}</Submit></div></ActionForm>
        {coupon && q.couponError && <p className="mb-4 text-sm text-bad">{t('لم يعد الكوبون صالحًا لهذه السلة.', 'The coupon no longer applies.')}</p>}
        <dl className="num space-y-2 text-[15px]"><div className="flex justify-between"><dt className="text-muted">{t('المجموع', 'Subtotal')}</dt><dd>{sar(q.subtotal, l)}</dd></div>{q.discount > 0 && <div className="flex justify-between text-good"><dt>{t('الخصم', 'Discount')} ({q.coupon!.code}) <Link href="/cart" className="underline">{t('إزالة', 'remove')}</Link></dt><dd>−{sar(q.discount, l)}</dd></div>}<div className="flex items-baseline justify-between border-t pt-3"><dt className="font-semibold text-ink">{t('الإجمالي', 'Total')}</dt><dd className="font-display text-2xl font-semibold text-ink">{sar(q.total, l)}</dd></div>{q.vatAmount > 0 && <p className="text-[13px] text-muted">{t(`يشمل ضريبة القيمة المضافة ${sar(q.vatAmount, 'ar')}`, `Includes VAT of ${sar(q.vatAmount, 'en')}`)}</p>}</dl>
        {u && needsPhone(u) ? <div className="mt-5 rounded-xl border border-primary/30 bg-tint p-4"><p className="text-[15px] font-semibold text-ink">{t('سجّل رقم جوالك أول', 'Add your mobile number first')}</p><p className="mt-1 text-[13px] text-muted">{t('ما يقدر أحد يشتري في زَبون قبل ما يسجّل رقم جواله.', 'A mobile number is required before buying on ZABOON.')}</p><Link href="/account/phone?next=/cart" className="btn-primary mt-3 w-full !min-h-13">{t('سجّل رقم الجوال', 'Add mobile number')}</Link></div>
          : u ? <ActionForm action={placeOrder} className="mt-5"><input type="hidden" name="key" value={randomToken(24)} /><input type="hidden" name="payee" value={payee} /><input type="hidden" name="coupon" value={q.coupon?.code ?? ''} />
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-paper p-3.5 text-[13px] leading-relaxed"><input type="checkbox" name="consent" className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" /><span>{t('أوافق على توفير المحتوى الرقمي فور الدفع، وأعلم أن حق فسخ العقد يسقط بعد ذلك ما لم يكن المنتج معيبًا أو مخالفًا لوصفه.', 'I agree to delivery of the digital content right after payment, and I understand the right to withdraw ends then unless the product is defective or not as described.')} <Link href="/page/refund" className="font-medium text-primary underline">{t('سياسة الاسترداد', 'Refund policy')}</Link></span></label>
          <Submit className="btn-primary mt-4 w-full !min-h-13 text-base">{q.total ? t(`ادفع ${sar(q.total, 'ar')}`, `Pay ${sar(q.total, 'en')}`) : t('احصل عليها مجانًا', 'Get them free')}</Submit></ActionForm>
          : <div className="mt-5 grid gap-2"><Link href="/login?next=/cart" className="btn-primary !min-h-13">{t('سجّل الدخول لإتمام الشراء', 'Sign in to check out')}</Link><Link href="/register?next=/cart" className="btn-line">{t('إنشاء حساب جديد', 'Create an account')}</Link></div>}
        <p className="mt-4 flex items-start gap-2 text-[13px] text-muted"><LockKeyhole size={16} className="mt-0.5 shrink-0" />{test ? t('بوابة اختبار: لن يُسحب أي مبلغ حقيقي.', 'Sandbox gateway: no real money is taken.') : t('تدفع في صفحة مزود الدفع الآمنة: مدى، Apple Pay، فيزا، ماستركارد، وSTC Pay بحسب التوفر.', 'You pay on the provider secure page: mada, Apple Pay, Visa, Mastercard or STC Pay where available.')}</p>
      </Panel>
    </div>
  );
}
