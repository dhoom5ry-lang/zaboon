import type { Instrumentation } from 'next';

/** يشغّل الفاحص التلقائي مع الخادم، ويلتقط كل خطأ لم يُعالَج في الصفحات والواجهات */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production' && process.env.ZB_NETLIFY !== '1') (await import('./lib/monitor')).startMonitor();
}
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  if (process.env.NEXT_RUNTIME === 'nodejs') await (await import('./lib/monitor')).recordError(err, request.path);
};
