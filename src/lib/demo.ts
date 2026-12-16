import 'server-only';
import { db } from './db';

/** يحذف كل ما هو تجريبي: حسابات ومتاجر ومنتجات العرض، وكل طلب مرّ ببوابة الاختبار. */
export async function purgeDemo() {
  await db.$transaction(async (tx) => {
    const orders = (await tx.order.findMany({ where: { isDemo: true }, select: { id: true } })).map((o) => o.id);
    const stores = (await tx.store.findMany({ where: { isDemo: true }, select: { id: true } })).map((s) => s.id);
    const touched = (await tx.orderItem.findMany({ where: { orderId: { in: orders } }, select: { productId: true } })).map((i) => i.productId);
    await tx.ledgerEntry.deleteMany({ where: { OR: [{ storeId: { in: stores } }, { orderItem: { orderId: { in: orders } } }] } });
    await tx.withdrawal.deleteMany({ where: { storeId: { in: stores } } });
    await tx.payment.deleteMany({ where: { OR: [{ orderId: { in: orders } }, { provider: 'sandbox' }] } });
    await tx.entitlement.deleteMany({ where: { orderItem: { orderId: { in: orders } } } });
    await tx.productCode.deleteMany({ where: { orderItem: { orderId: { in: orders } } } }); // كود شوهد في الاختبار لا يُباع
    await tx.order.deleteMany({ where: { id: { in: orders } } });
    await tx.orderItem.deleteMany({ where: { storeId: { in: stores } } });
    await tx.product.deleteMany({ where: { isDemo: true } });
    await tx.store.deleteMany({ where: { id: { in: stores } } });
    await tx.review.deleteMany({ where: { isDemo: true } });
    const demoUsers = (await tx.user.findMany({ where: { isDemo: true }, select: { id: true } })).map((u) => u.id);
    await tx.storedFile.deleteMany({ where: { ownerId: { in: demoUsers } } });
    await tx.user.deleteMany({ where: { id: { in: demoUsers } } });
    await tx.paymentEvent.deleteMany({ where: { provider: { in: ['sandbox', 'sandbox-ledger'] } } });
    for (const id of new Set(touched)) {
      const sales = await tx.orderItem.count({ where: { productId: id, refundedAt: null, order: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } } });
      await tx.product.updateMany({ where: { id }, data: { salesCount: sales } });
    }
  }, { timeout: 60_000 });
}
