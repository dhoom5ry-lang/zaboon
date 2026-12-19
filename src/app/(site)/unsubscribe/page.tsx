import { db } from '@/lib/db';
import { getT } from '@/lib/i18n';
import { Empty } from '@/components/ui';
export default async function Unsub({ searchParams }: { searchParams: Promise<{ token?: string }> }) { const { t } = await getT(); const { token = '' } = await searchParams; const r = token ? await db.newsletterSubscriber.updateMany({ where: { token }, data: { unsubscribedAt: new Date() } }) : { count: 0 }; return <div className="wrap pt-10"><Empty icon="Bell" title={r.count ? t('أُلغي اشتراكك', 'You are unsubscribed') : t('رابط غير صحيح', 'Invalid link')} text={r.count ? t('لن تصلك رسائل تسويقية بعد الآن.', 'You will not get marketing email any more.') : undefined} /></div>; }
