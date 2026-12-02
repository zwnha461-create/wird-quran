// ─── ملف الهوية السريع (White-Label Brand Configuration) ──────────────────────
// عدّل القيم هنا فقط لتخصيص اسم المنصة وشعارها وألوانها لأي شركة أو جهة في دقيقتين.

import type { AccentName, ThemeName } from '../lib/store';

export const BRAND = {
  /** الاسم الرئيسي الظاهر في الترويسة وبطاقات المشاركة */
  name: 'ورد القرآن',
  /** الوصف المختصر أسفل الاسم */
  tagline: 'سكون القراءة والختمة',
  /** نص التوقيع أسفل بطاقات الآيات المصدّرة كصور */
  cardWatermark: 'ورد القرآن',
  /** السمة الافتراضية عند أول زيارة */
  defaultTheme: 'light' as ThemeName,
  /** لون الهوية الافتراضي: cedar | sapphire | amber | plum */
  defaultAccent: 'cedar' as AccentName,
  /** رقم الإصدار الظاهر في الإعدادات */
  version: '5.0',
} as const;
