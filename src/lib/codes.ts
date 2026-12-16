import 'server-only';
import { db, type Tx } from './db';
import { encrypt, hmac } from './crypto';
import { notify } from './notify';

const HOLD_MIN = 30;
const free = () => ({ assignedAt: null, OR: [{ reservedUntil: null }, { reservedUntil: { lt: new Date() } }] });

export const stockOf = (productId: string, client: Tx = db) => client.productCode.count({ where: { productId, ...free() } });

/** يحجز كودًا لهذا الطلب نصف ساعة، فلا يدفع زبونان ثمن آخر كود. يعيد false إن نفد المخزون. */
export async function reserveCode(tx: Tx, productId: string, orderId: string) {
  const now = new Date(), until = new Date(now.getTime() + HOLD_MIN * 60e3);
  const r = await tx.$queryRaw<{ id: string }[]>`
    UPDATE "ProductCode" SET "reservedOrderId"=${orderId}, "reservedUntil"=${until} WHERE "id" = (
      SELECT "id" FROM "ProductCode" WHERE "productId"=${productId} AND "assignedAt" IS NULL AND ("reservedUntil" IS NULL OR "reservedUntil" < ${now})
      ORDER BY "createdAt","id" LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING "id"`;
  return r.length === 1;
}
export const releaseCodes = (orderId: string) => db.productCode.updateMany({ where: { reservedOrderId: orderId, assignedAt: null }, data: { reservedOrderId: null, reservedUntil: null } });

/** يسلّم كودًا واحدًا لعنصر الطلب: المحجوز له أولًا، ثم أي كود متاح */
export async function assignCode(tx: Tx, item: { id: string; productId: string; orderId: string }, userId: string) {
  const now = new Date();
  const r = await tx.$queryRaw<{ id: string }[]>`
    UPDATE "ProductCode" SET "orderItemId"=${item.id}, "userId"=${userId}, "assignedAt"=${now}, "reservedUntil"=NULL WHERE "id" = (
      SELECT "id" FROM "ProductCode" WHERE "productId"=${item.productId} AND "assignedAt" IS NULL
        AND ("reservedOrderId"=${item.orderId} OR "reservedUntil" IS NULL OR "reservedUntil" < ${now})
      ORDER BY ("reservedOrderId" IS NOT DISTINCT FROM ${item.orderId}) DESC, "createdAt", "id" LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING "id"`;
  return r.length === 1;
}

/** يضيف أكوادًا جديدة ويتجاهل المكرر، ثم يسلّم من دفع وانتظر */
export async function addCodes(product: { id: string; title: string }, values: string[]) {
  const unique = [...new Set(values)];
  const r = await db.productCode.createMany({ data: unique.map((v) => ({ productId: product.id, valueEncrypted: encrypt(v), valueHash: hmac('product-code', v) })), skipDuplicates: true });
  const waiting = await db.orderItem.findMany({ where: { productId: product.id, refundedAt: null, codes: { none: {} }, order: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } }, orderBy: { order: { paidAt: 'asc' } }, include: { order: true } });
  let delivered = 0;
  for (const w of waiting) {
    if (!(await db.$transaction((tx) => assignCode(tx, w, w.order.userId)))) break;
    delivered++;
    await notify(w.order.userId, { type: 'order', ar: `وصل كود «${product.title}» إلى مكتبتك`, en: `Your code for "${product.title}" is in your library`, href: '/account/library', email: true });
  }
  return { added: r.count, skipped: values.length - r.count, delivered };
}
