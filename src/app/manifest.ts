import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'زَبون | ZABOON', short_name: 'زَبون', description: 'سوق المنتجات الرقمية', start_url: '/market', display: 'standalone', dir: 'rtl', lang: 'ar', background_color: '#FFFFFF', theme_color: '#B85C38', icons: [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
}
