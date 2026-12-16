import { db } from '@/lib/db';
import { sha256 } from '@/lib/crypto';
export async function GET(req: Request) {
  const t = await db.authToken.findUnique({ where: { tokenHash: sha256(new URL(req.url).searchParams.get('token') ?? '') } });
  if (t && t.purpose === 'VERIFY' && !t.usedAt && t.expiresAt > new Date()) { await db.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: new Date() } }); await db.authToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }); }
  return new Response(null, { status: 303, headers: { Location: '/account' } });
}
