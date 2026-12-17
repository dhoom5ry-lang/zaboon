import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';
import { randomToken, sha256 } from './crypto';
import { SOURCES } from './sources';
import { APP_URL, NETLIFY } from './host';
import type { Role } from '@/generated/prisma/client';

const COOKIE = 'zb_session';
const DAYS = 30;
const secure = process.env.NODE_ENV === 'production' && APP_URL.startsWith('https');

export async function clientIp() {
  const h = await headers();
  if (NETLIFY) return (h.get('x-nf-client-connection-ip') ?? 'local').slice(0, 64);
  // عنوان تضعه شبكة الاستضافة، ثم آخر عنوان أضافه الوسيط. أول عنوان قابل للتزوير من الزائر.
  const xf = h.get('x-forwarded-for')?.split(',').map((x) => x.trim()).filter(Boolean);
  return (h.get('cf-connecting-ip') ?? xf?.at(-1) ?? 'local').slice(0, 64);
}

export async function createSession(userId: string) {
  const token = randomToken();
  const h = await headers();
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.session.create({ data: { userId, tokenHash: sha256(token), userAgent: h.get('user-agent')?.slice(0, 250), ip: await clientIp(), expiresAt } });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', expires: expiresAt });
}
export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(COOKIE);
}

export const getSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { include: { store: true } } } });
  if (!s || s.expiresAt < new Date() || s.user.status !== 'ACTIVE') return null;
  if (Date.now() - s.lastSeenAt.getTime() > 10 * 60e3) await db.session.updateMany({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  return s;
});
export const getUser = cache(async () => (await getSession())?.user ?? null);

export async function requireUser(next?: string) {
  const u = await getUser();
  if (!u) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  return u;
}

/** كل دور إداري وما يستطيع الوصول إليه. التحقق في الخادم عند كل صفحة وكل عملية. */
export const PERMS = {
  stats: ['ADMIN', 'FINANCE', 'MODERATOR', 'SUPPORT'],
  users: ['ADMIN'],
  sellers: ['ADMIN', 'MODERATOR'],
  products: ['ADMIN', 'MODERATOR'],
  content: ['ADMIN'],
  reports: ['ADMIN', 'MODERATOR'],
  tickets: ['ADMIN', 'SUPPORT', 'MODERATOR'],
  finance: ['ADMIN', 'FINANCE'],
  coupons: ['ADMIN'],
  settings: ['ADMIN'],
  audit: ['ADMIN'],
} satisfies Record<string, Role[]>;
export type Perm = keyof typeof PERMS;
export const can = (role: Role, perm: Perm) => (PERMS[perm] as Role[]).includes(role);

export async function requirePerm(perm: Perm) {
  const u = await getUser();
  if (!u) redirect('/login?next=/admin');
  if (!can(u.role, perm)) redirect('/denied');
  return u;
}
export async function requireSeller() {
  const u = await requireUser('/seller');
  if (!u.store) redirect('/seller/apply');
  if (u.store.status !== 'APPROVED') redirect('/seller/apply');
  return { user: u, store: u.store };
}
export async function audit(actor: { id: string; email: string } | null, action: string, target?: string, data: object = {}) {
  await db.auditLog.create({ data: { actorId: actor?.id, actor: actor?.email ?? 'system', action, target, data, ip: await clientIp().catch(() => null) } });
}

/** يعيد false إذا تجاوز المفتاح الحد خلال النافذة الزمنية */
export async function rateLimit(key: string, max: number, windowSec: number) {
  const resetAt = new Date(Date.now() + windowSec * 1000);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key","count","resetAt") VALUES (${key},1,${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < now() AT TIME ZONE 'UTC' THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() AT TIME ZONE 'UTC' THEN ${resetAt} ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return rows[0].count <= max;
}

/** معرّف زائر مجهول للسلة والتوصيات. تضعه proxy.ts في كل طلب. */
export const visitorId = cache(async () => (await headers()).get('x-visitor') ?? (await cookies()).get('zb_v')?.value ?? 'anon');
/** من أين جاء الزائر (آخر مصدر خارجي خلال أسبوع) */
export const visitSource = cache(async () => { const s = (await headers()).get('x-source') ?? 'direct'; return s in SOURCES ? s : 'other'; });
export const cartKey = cache(async () => { const u = await getUser(); return u ? `u:${u.id}` : `v:${await visitorId()}`; });

/** رابط تعيين كلمة مرور: ساعة واحدة، مرة واحدة، ويلغي ما قبله */
export async function resetLink(userId: string) {
  const token = randomToken();
  await db.authToken.deleteMany({ where: { userId, purpose: 'RESET', usedAt: null } });
  await db.authToken.create({ data: { userId, purpose: 'RESET', tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600e3) } });
  return `/reset?token=${token}`;
}
