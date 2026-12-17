import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // لا أسرار هنا: هذه القيم تدخل ملفات البناء
  env: { ZB_NETLIFY: process.env.NETLIFY ? '1' : '', ZB_HOST_URL: process.env.NETLIFY ? process.env.URL ?? '' : '' },
  outputFileTracingIncludes: { '/': ['./src/landing/landing.html'] },
  serverExternalPackages: ['sharp', 'pg', 'nodemailer'],
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      ],
    }];
  },
};
export default config;
