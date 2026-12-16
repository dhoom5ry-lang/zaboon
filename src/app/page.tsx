import { Suspense } from 'react';
import { db } from '@/lib/db';
import { list } from '@/lib/catalog';
import { getT } from '@/lib/i18n';
import { Hero } from '@/components/client';
import { BannerSlide, Section } from '@/components/home';

const now = () => ({ AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }] });
const Wait = () => <div className="wrap mt-16"><div className="skeleton mb-6 h-8 w-52" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton aspect-[3/4]" />)}</div></div>;

export default async function Home() {
  const { t } = await getT();
  const [banners, sections, art] = await Promise.all([
    db.banner.findMany({ where: { active: true, ...now() }, orderBy: { position: 'asc' } }),
    db.homeSection.findMany({ where: { visible: true, ...now() }, orderBy: { position: 'asc' } }),
    list({}, [{ editorsPick: 'desc' }, { salesCount: 'desc' }], 24),
  ]);
  return (
    <>
      <h1 className="sr-only">{t('زَبون، سوق المنتجات الرقمية', 'ZABOON, the digital products marketplace')}</h1>
      {banners.length > 0 && <div className="wrap pt-5"><Hero slides={banners.map((b, i) => <BannerSlide key={b.id} b={b} items={[...art.slice(i * 5), ...art.slice(0, i * 5)].slice(0, b.scene === 'market' ? 12 : 3)} />)} /></div>}
      {sections.map((s) => <Suspense key={s.id} fallback={<Wait />}><Section s={s} /></Suspense>)}
    </>
  );
}
