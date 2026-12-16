'use client';
import { useT } from '@/components/client';
export default function ErrorPage({ reset }: { reset: () => void }) { const { t } = useT(); return <div className="wrap pt-10"><div className="card px-6 py-14 text-center"><h1 className="text-xl">{t('حدث خطأ من جهتنا', 'Something failed on our side')}</h1><p className="mt-2 text-muted">{t('لم تتأثر مشترياتك. أعد المحاولة، وإن تكرر الخطأ فتواصل معنا.', 'Your purchases are safe. Try again, and contact us if it repeats.')}</p><button className="btn-primary mt-5" onClick={reset}>{t('إعادة المحاولة', 'Try again')}</button></div></div>; }
