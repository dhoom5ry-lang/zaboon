import 'server-only';
import { db } from './db';
import { Prisma } from '@/generated/prisma/client';

/** مبيعات يومية بتوقيت الرياض، من الطلبات المدفوعة غير المستردة */
export async function salesByDay(days: number, storeId?: string) {
  const rows = await db.$queryRaw<{ d: string; v: bigint; c: bigint; n: bigint }[]>`
    SELECT to_char((o."paidAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Riyadh')::date,'YYYY-MM-DD') d, sum(i."paid") v, sum(i."commission") c, count(*) n
    FROM "OrderItem" i JOIN "Order" o ON o."id"=i."orderId"
    WHERE o."paidAt" >= ${new Date(Date.now() - days * 864e5)} AND o."status" IN ('PAID','PARTIALLY_REFUNDED') AND i."refundedAt" IS NULL ${storeId ? Prisma.sql`AND i."storeId"=${storeId}` : Prisma.empty}
    GROUP BY 1`;
  const m = new Map(rows.map((r) => [r.d, r]));
  return Array.from({ length: days }, (_, i) => { const k = new Date(Date.now() + 3 * 3600e3 - (days - 1 - i) * 864e5).toISOString().slice(0, 10), r = m.get(k); return { k: k.slice(5), v: Number(r?.v ?? 0), c: Number(r?.c ?? 0), n: Number(r?.n ?? 0) }; });
}
export const sum = (a: { v: number }[]) => a.reduce((x, y) => x + y.v, 0);
export function change(now: number, before: number) { return before ? Math.round(((now - before) / before) * 100) : null; }
