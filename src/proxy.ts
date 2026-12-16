import { NextResponse, type NextRequest } from 'next/server';
import { sourceOf } from '@/lib/sources';

/** سياسة محتوى بمفتاح لكل طلب، ومعرّف زائر مجهول، وحفظ رمز الإحالة. */
export function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === 'development';
  const csp = [
    `default-src 'self'`, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`, `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data:`, `font-src 'self'`, `connect-src 'self'${dev ? ' ws:' : ''}`, `frame-src https://www.youtube-nocookie.com https://player.vimeo.com`,
    `object-src 'none'`, `base-uri 'self'`, `form-action 'self' https://*.moyasar.com`, `frame-ancestors 'none'`,
  ].join('; ');
  const headers = new Headers(req.headers);
  const old = req.cookies.get('zb_v')?.value;
  const v = old && /^[\w-]{36}$/.test(old) ? old : crypto.randomUUID();
  headers.set('x-visitor', v);
  headers.set('x-nonce', nonce);
  const cameFrom = sourceOf(req.nextUrl.searchParams.get('utm_source'), req.headers.get('referer'), req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  headers.set('x-source', cameFrom ?? req.cookies.get('zb_src')?.value ?? 'direct');
  headers.set('x-path', req.nextUrl.pathname + req.nextUrl.search);
  headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', csp);
  const secure = req.headers.get('x-forwarded-proto') === 'https';
  if (v !== old) res.cookies.set('zb_v', v, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 31536000 });
  if (cameFrom) res.cookies.set('zb_src', cameFrom, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 7 * 86400 });
  const ref = req.nextUrl.searchParams.get('ref');
  if (ref && /^\w{6,12}$/.test(ref)) res.cookies.set('zb_ref', ref, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 30 * 86400 });
  return res;
}
export const config = { matcher: ['/((?!api|_next/static|_next/image|icon|apple-icon|favicon.ico|manifest|robots.txt|sitemap.xml).*)'] };
