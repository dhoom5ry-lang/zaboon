import { createHmac } from 'node:crypto';
import type { Config } from '@netlify/functions';

/** كل 6 ساعات: يطلب من الموقع فحص نفسه. الفحص أطول من حد المهمة المجدولة، فنكتفي ببدئه. */
export default async () => {
  const site = process.env.APP_URL || process.env.URL, secret = process.env.APP_SECRET;
  if (!site || !secret) throw new Error('APP_SECRET or URL is missing');
  const at = String(Date.now()), key = createHmac('sha256', secret).update('monitor-scan').digest();
  try {
    const r = await fetch(`${site.replace(/\/$/, '')}/api/monitor/scan`, { method: 'POST', headers: { 'x-monitor-at': at, 'x-monitor-sign': createHmac('sha256', key).update(at).digest('base64url') }, signal: AbortSignal.timeout(25_000) });
    console.log('monitor', r.status);
  } catch (e) { if ((e as Error).name !== 'TimeoutError') throw e; }
};
export const config: Config = { schedule: '17 */6 * * *' };
