import { db } from '@/lib/db';
import { audit, can, getUser } from '@/lib/auth';
const cell = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
export async function GET() {
  const u = await getUser(); if (!u || !can(u.role, 'finance')) return new Response('Forbidden', { status: 403 });
  const xs = await db.orderItem.findMany({ where: { order: { paidAt: { not: null } } }, orderBy: { order: { paidAt: 'desc' } }, take: 50000, include: { order: { include: { user: { select: { email: true } } } }, store: { select: { name: true } } } });
  await audit(u, 'orders.export');
  const rows = [['رقم الطلب', 'التاريخ', 'المشتري', 'المتجر', 'المنتج', 'السعر', 'الخصم', 'المدفوع', 'العمولة', 'صافي البائع', 'الحالة', 'اختبار'], ...xs.map((x) => [x.order.number, x.order.paidAt!.toISOString(), x.order.user.email, x.store.name, x.title, ...[x.price, x.discount, x.paid, x.commission, x.sellerNet].map((n) => (n / 100).toFixed(2)), x.refundedAt ? 'مسترد' : 'مدفوع', x.order.isDemo ? 'نعم' : 'لا'])];
  return new Response('﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="zaboon-orders.csv"`, 'Cache-Control': 'no-store' } });
}
