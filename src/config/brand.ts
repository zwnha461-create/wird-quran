// ─── ملف الهوية السريع (White-Label Brand Configuration) ──────────────────────
// عدّل القيم هنا فقط لتخصيص اسم المنصة وشعارها وألوانها لأي شركة أو جهة في دقيقتين.

import type { AccentName, ThemeName } from '../lib/store';

export const BRAND = {
  /** الاسم الرئيسي الظاهر في الترويسة وبطاقات المشاركة */
  name: 'ورد القرآن',
  /** الوصف المختصر أسفل الاسم */
  tagline: 'مصحف المدينة • ٦٠٤ صفحات',
  /** نص التوقيع أسفل بطاقات الآيات المصدّرة كصور */
  cardWatermark: 'ورد القرآن',
  /** السمة الافتراضية عند أول زيارة */
  defaultTheme: 'light' as ThemeName,
  /** لون الهوية الافتراضي: emerald | navy | gold | burgundy */
  defaultAccent: 'emerald' as AccentName,
  /** رقم الإصدار الظاهر في الإعدادات */
  version: '3.0',
} as const;
