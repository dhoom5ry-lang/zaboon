import 'server-only';
import { db } from './db';

export async function recount(productId: string) {
  const r = await db.review.aggregate({ where: { productId, hidden: false }, _avg: { rating: true }, _count: true });
  await db.product.update({ where: { id: productId }, data: { ratingAvg: r._avg.rating ?? 0, ratingCount: r._count } });
}
