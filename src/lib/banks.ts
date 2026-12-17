/** رمز البنك هو الخانتان بعد رقمي التحقق في الآيبان السعودي: SAxx[80]... */
export const BANKS: Record<string, { ar: string; en: string; codes: string[] }> = {
  rajhi: { ar: 'مصرف الراجحي', en: 'Al Rajhi Bank', codes: ['80'] },
  snb: { ar: 'البنك الأهلي السعودي', en: 'Saudi National Bank', codes: ['10', '40'] },
  riyad: { ar: 'بنك الرياض', en: 'Riyad Bank', codes: ['20'] },
  inma: { ar: 'مصرف الإنماء', en: 'Alinma Bank', codes: ['05'] },
  albilad: { ar: 'بنك البلاد', en: 'Bank Albilad', codes: ['15'] },
  sab: { ar: 'البنك السعودي الأول', en: 'Saudi Awwal Bank', codes: ['45', '50'] },
  bsf: { ar: 'البنك السعودي الفرنسي', en: 'Banque Saudi Fransi', codes: ['55'] },
  anb: { ar: 'البنك العربي الوطني', en: 'Arab National Bank', codes: ['30'] },
  aljazira: { ar: 'بنك الجزيرة', en: 'Bank Aljazira', codes: ['60'] },
  saib: { ar: 'البنك السعودي للاستثمار', en: 'Saudi Investment Bank', codes: ['65'] },
  stc: { ar: 'إس تي سي بنك', en: 'STC Bank', codes: ['78'] },
  other: { ar: 'بنك آخر', en: 'Another bank', codes: [] },
};
export const bankOfIban = (iban: string) => Object.keys(BANKS).find((k) => BANKS[k].codes.includes(iban.slice(4, 6))) ?? 'other';
export const bankName = (k: string | null | undefined, l: 'ar' | 'en') => (k && BANKS[k] ? BANKS[k][l] : '');
