import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import type { Locale } from './format';

export const getLocale = cache(async (): Promise<Locale> => ((await cookies()).get('zb_lang')?.value === 'en' ? 'en' : 'ar'));
export const getT = cache(async () => {
  const locale = await getLocale();
  return { locale, dir: locale === 'ar' ? 'rtl' as const : 'ltr' as const, t: (ar: string, en: string) => (locale === 'ar' ? ar : en) };
});
