import { processWebhook } from '@/lib/orders';
import { json } from '@/lib/api';

export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const raw = await req.text();
  if (raw.length > 200_000) return json({ error: 'too large' }, 413);
  try {
    const r = await processWebhook((await ctx.params).provider, raw, req.headers);
    return json({ result: r.result }, r.status);
  } catch (e) {
    console.error('webhook failed', (e as Error).message);
    return json({ error: 'retry' }, 500); // يعيد المزود الإرسال
  }
}
