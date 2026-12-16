import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';
export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/seller', '/account', '/cart', '/checkout', '/sandbox', '/api'] }, sitemap: `${env.appUrl}/sitemap.xml` }; }
