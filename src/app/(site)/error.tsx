'use client';
import { useEffect } from 'react';
import { useT } from '@/components/client';
// لخطأ الخادم رقم digest وقد سُجّل هناك، فلا نبلغ إلا عن أخطاء المتصفح
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) { const { t } = useT(); useEffect(() => { if (!error.digest) window.dispatchEvent(new ErrorEvent('error', { error })); }, [error]); return <div className="wrap pt-10"><div className="card px-6 py-14 text-center"><h1 className="text-xl">{t('حدث خطأ من جهتنا', 'Something failed on our side')}</h1><p className="mt-2 text-muted">{t('لم تتأثر مشترياتك. أعد المحاولة، وإن تكرر الخطأ فتواصل معنا.', 'Your purchases are safe. Try again, and contact us if it repeats.')}</p><button className="btn-primary mt-5" onClick={reset}>{t('إعادة المحاولة', 'Try again')}</button></div></div>; }
