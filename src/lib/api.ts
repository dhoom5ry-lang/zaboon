import 'server-only';
import { env } from './env';

/** حماية CSRF لواجهات الكتابة: المصدر يجب أن يكون الموقع نفسه */
export function sameOrigin(req: Request) {
  const o = req.headers.get('origin');
  if (!o) return false;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try { return new URL(o).host === host || o === new URL(env.appUrl).origin; } catch { return false; }
}
export const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
