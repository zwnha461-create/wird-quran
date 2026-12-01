// ─── ثوابت مصحف المدينة والقراء وخطط الختمة ───────────────────────────────────

export interface Reciter {
  id: string;
  name: string;
  shortName: string;
  style: string;
  everyAyahFolder: string;
}

export const DEFAULT_RECITER_ID = 'ali_jaber';

export const RECITERS: Reciter[] = [
  {
    id: 'ali_jaber',
    name: 'الشيخ علي جابر',
    shortName: 'علي جابر',
    style: 'تلاوة الحرم المكي',
    everyAyahFolder: 'Ali_Jaber_64kbps',
  },
  {
    id: 'alafasy',
    name: 'الشيخ مشاري راشد العفاسي',
    shortName: 'العفاسي',
    style: 'مرتل',
    everyAyahFolder: 'Alafasy_128kbps',
  },
  {
    id: 'husary',
    name: 'الشيخ محمود خليل الحصري',
    shortName: 'الحصري',
    style: 'مرتل متقن',
    everyAyahFolder: 'Husary_128kbps',
  },
  {
    id: 'maher',
    name: 'الشيخ ماهر المعيقلي',
    shortName: 'المعيقلي',
    style: 'تلاوة الحرم المكي',
    everyAyahFolder: 'MaherAlMuaiqly128kbps',
  },
  {
    id: 'abdulbasit',
    name: 'الشيخ عبد الباسط عبد الصمد',
    shortName: 'عبد الباسط',
    style: 'مرتل',
    everyAyahFolder: 'Abdul_Basit_Murattal_192kbps',
  },
  {
    id: 'minshawy',
    name: 'الشيخ محمد صديق المنشاوي',
    shortName: 'المنشاوي',
    style: 'مرتل خاشع',
    everyAyahFolder: 'Minshawy_Murattal_128kbps',
  },
];

export function getReciter(reciterId: string): Reciter {
  return RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0];
}

export interface JuzRange {
  juz: number;
  startPage: number;
  endPage: number;
  name: string;
}

const JUZ_NAMES: string[] = [
  'الم',
  'سيقول',
  'تلك الرسل',
  'لن تنالوا',
  'والمحصنات',
  'لا يحب الله',
  'وإذا سمعوا',
  'ولو أننا',
  'قال الملأ',
  'واعلموا',
  'يعتذرون',
  'وما من دابة',
  'وما أبرئ',
  'ربما',
  'سبحان الذي',
  'قال ألم',
  'اقترب للناس',
  'قد أفلح',
  'وقال الذين',
  'أمن خلق',
  'اتل ما أوحي',
  'ومن يقنت',
  'وما لي',
  'فمن أظلم',
  'إليه يرد',
  'حم',
  'قال فما خطبكم',
  'قد سمع الله',
  'تبارك الذي',
  'عمّ يتساءلون',
];

/** نطاق صفحات الأجزاء الثلاثين في مصحف المدينة النبوية (٦٠٤ صفحات) */
export const JUZ_RANGES: JuzRange[] = Array.from({ length: 30 }, (_, idx) => {
  const juz = idx + 1;
  const startPage = juz === 1 ? 1 : 22 + (juz - 2) * 20;
  const endPage = juz === 1 ? 21 : juz === 30 ? 604 : startPage + 19;
  return { juz, startPage, endPage, name: JUZ_NAMES[idx] };
});

export function juzForPage(page: number): JuzRange {
  for (const r of JUZ_RANGES) {
    if (page >= r.startPage && page <= r.endPage) return r;
  }
  return JUZ_RANGES[0];
}

export interface KhatmaPlan {
  id: string;
  title: string;
  subtitle: string;
  pagesPerWird: number;
}

export const KHATMA_PLANS: KhatmaPlan[] = [
  { id: 'month', title: 'ختمة في شهر', subtitle: 'جزء كامل يوميًا', pagesPerWird: 20 },
  { id: 'two_months', title: 'ختمة في شهرين', subtitle: 'نصف جزء يوميًا', pagesPerWird: 10 },
  { id: 'quarter', title: 'ختمة في ٣ أشهر', subtitle: '٧ صفحات يوميًا', pagesPerWird: 7 },
  { id: 'steady', title: 'ورد يومي متوازن', subtitle: '٤ صفحات يوميًا', pagesPerWird: 4 },
  { id: 'light', title: 'ورد خفيف ميسّر', subtitle: 'صفحتان يوميًا', pagesPerWird: 2 },
];
