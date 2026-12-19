/** أنشطة المتجر التي يختارها البائع في معالج الإنشاء: [المفتاح، عربي، إنجليزي، أيقونة] */
export const ACTIVITY_LIST: [string, string, string, string][] = [
  ['cards', 'بطاقات رقمية', 'Gift and top-up cards', 'Gift'],
  ['keys', 'مفاتيح تطبيقات وألعاب', 'App and game keys', 'Puzzle'],
  ['subscriptions', 'اشتراكات', 'Subscriptions', 'Crown'],
  ['ebooks', 'الكتب الرقمية', 'E-books', 'BookOpen'],
  ['templates', 'قوالب وتصاميم', 'Templates and designs', 'LayoutTemplate'],
  ['courses', 'دورات تعليمية', 'Courses', 'GraduationCap'],
  ['fonts', 'خطوط', 'Fonts', 'Type'],
  ['software', 'برامج وإضافات', 'Software and plugins', 'Code'],
  ['audio', 'صوتيات وموسيقى', 'Audio and music', 'Music'],
  ['media', 'صور وفيديو', 'Photos and video', 'Camera'],
  ['services', 'خدمات رقمية', 'Digital services', 'Wrench'],
  ['other', 'أخرى', 'Other', 'Box'],
];
export const ACTIVITIES = ACTIVITY_LIST.map((a) => a[0]);
