import { db } from '@/lib/db';
import { json } from '@/lib/api';
import { clientIp, getUser, rateLimit } from '@/lib/auth';
import { slugify } from '@/lib/format';
import { reserved } from '@/lib/store-link';

/** هل رابط المتجر متاح؟ يُسأل أثناء الكتابة، والحجز الفعلي عند إرسال الطلب */
export async function GET(req: Request) {
  const u = await getUser();
  if (!u) return json({ error: 'login' }, 401);
  if (!(await rateLimit(`store-name:${await clientIp()}`, 60, 60))) return json({ error: 'slow down' }, 429);
  const s = slugify(new URL(req.url).searchParams.get('q') ?? '');
  if (reserved(s)) return json({ slug: s, free: false });
  const hit = await db.store.findFirst({ where: { OR: [{ slug: s }, { oldSlugs: { has: s } }], ownerId: { not: u.id } }, select: { ownerId: true } });
  return json({ slug: s, free: !hit });
}
