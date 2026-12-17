import { json } from '@/lib/api';
import { hmac, safeEqual } from '@/lib/crypto';
import { scan } from '@/lib/monitor';

export const maxDuration = 60;
/** تستدعيه المهمة المجدولة فقط، بتوقيع صالح لخمس دقائق */
export async function POST(req: Request) {
  const at = req.headers.get('x-monitor-at') ?? '', sign = req.headers.get('x-monitor-sign') ?? '';
  if (!(Math.abs(Date.now() - Number(at)) < 300_000) || !safeEqual(sign, hmac('monitor-scan', at))) return json({ error: 'forbidden' }, 403);
  return json(await scan());
}
