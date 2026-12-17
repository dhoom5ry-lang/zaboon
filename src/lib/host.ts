/** القيم تُثبَّت وقت البناء من next.config.ts. على Netlify كل طلب دالة مستقلة، فلا مؤقتات ولا عمل بعد الرد. */
export const NETLIFY = process.env.ZB_NETLIFY === '1';
export const APP_URL = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || process.env.ZB_HOST_URL || 'http://localhost:3000').replace(/\/$/, '');
/** أكبر ملف يُحفظ داخل قاعدة البيانات بالميجابايت. رد Netlify لا يتجاوز 20. */
export const DB_FILE_LIMIT = NETLIFY ? 18 : 50;
