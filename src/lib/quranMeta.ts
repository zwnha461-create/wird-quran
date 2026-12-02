// ─── البيانات القرآنية الثابتة: ١٨ قارئًا، ٣٠ جزءًا، ٦٠ حزبًا، السور المأثورة، آية اليوم، الأوسمة ───

export interface Reciter {
  id: string;
  name: string;
  shortName: string;
  style: string;
  everyAyahFolder: string;
}

export const DEFAULT_RECITER_ID = 'ali_jaber';

export const RECITERS: Reciter[] = [
  { id: 'ali_jaber', name: 'الشيخ علي جابر', shortName: 'علي جابر', style: 'تلاوة الحرم المكي', everyAyahFolder: 'Ali_Jaber_64kbps' },
  { id: 'alafasy', name: 'الشيخ مشاري راشد العفاسي', shortName: 'العفاسي', style: 'مرتل', everyAyahFolder: 'Alafasy_128kbps' },
  { id: 'husary', name: 'الشيخ محمود خليل الحصري', shortName: 'الحصري', style: 'مرتل متقن', everyAyahFolder: 'Husary_128kbps' },
  { id: 'husary_muallim', name: 'الشيخ الحصري (المعلّم)', shortName: 'الحصري المعلّم', style: 'تعليمي للحفظ', everyAyahFolder: 'Husary_Muallim_128kbps' },
  { id: 'maher', name: 'الشيخ ماهر المعيقلي', shortName: 'المعيقلي', style: 'الحرم المكي', everyAyahFolder: 'MaherAlMuaiqly128kbps' },
  { id: 'abdulbasit', name: 'الشيخ عبد الباسط عبد الصمد', shortName: 'عبد الباسط', style: 'مرتل', everyAyahFolder: 'Abdul_Basit_Murattal_192kbps' },
  { id: 'minshawy', name: 'الشيخ محمد صديق المنشاوي', shortName: 'المنشاوي', style: 'مرتل خاشع', everyAyahFolder: 'Minshawy_Murattal_128kbps' },
  { id: 'sudais', name: 'الشيخ عبد الرحمن السديس', shortName: 'السديس', style: 'الحرم المكي', everyAyahFolder: 'Abdurrahmaan_As-Sudais_192kbps' },
  { id: 'shuraym', name: 'الشيخ سعود الشريم', shortName: 'الشريم', style: 'الحرم المكي', everyAyahFolder: 'Saood_ash-Shuraym_128kbps' },
  { id: 'ghamadi', name: 'الشيخ سعد الغامدي', shortName: 'سعد الغامدي', style: 'مرتل', everyAyahFolder: 'Ghamadi_40kbps' },
  { id: 'dosari', name: 'الشيخ ياسر الدوسري', shortName: 'ياسر الدوسري', style: 'الحرم المكي', everyAyahFolder: 'Yasser_Ad-Dussary_128kbps' },
  { id: 'qatami', name: 'الشيخ ناصر القطامي', shortName: 'ناصر القطامي', style: 'مرتل', everyAyahFolder: 'Nasser_Alqatami_128kbps' },
  { id: 'hudhaify', name: 'الشيخ علي الحذيفي', shortName: 'الحذيفي', style: 'المسجد النبوي', everyAyahFolder: 'Hudhaify_128kbps' },
  { id: 'ayyoub', name: 'الشيخ محمد أيوب', shortName: 'محمد أيوب', style: 'المسجد النبوي', everyAyahFolder: 'Muhammad_Ayyoub_128kbps' },
  { id: 'jibreel', name: 'الشيخ محمد جبريل', shortName: 'محمد جبريل', style: 'مرتل', everyAyahFolder: 'Muhammad_Jibreel_128kbps' },
  { id: 'shatri', name: 'الشيخ أبو بكر الشاطري', shortName: 'الشاطري', style: 'مرتل', everyAyahFolder: 'Abu_Bakr_Ash-Shaatree_128kbps' },
  { id: 'ajamy', name: 'الشيخ أحمد العجمي', shortName: 'العجمي', style: 'مرتل', everyAyahFolder: 'ahmed_ibn_ali_al_ajamy_128kbps' },
  { id: 'banna', name: 'الشيخ محمود علي البنا', shortName: 'محمود البنا', style: 'مرتل', everyAyahFolder: 'mahmoud_ali_al_banna_32kbps' },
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
  'الم', 'سيقول', 'تلك الرسل', 'لن تنالوا', 'والمحصنات', 'لا يحب الله', 'وإذا سمعوا', 'ولو أننا',
  'قال الملأ', 'واعلموا', 'يعتذرون', 'وما من دابة', 'وما أبرئ', 'ربما', 'سبحان الذي', 'قال ألم',
  'اقترب للناس', 'قد أفلح', 'وقال الذين', 'أمن خلق', 'اتل ما أوحي', 'ومن يقنت', 'وما لي', 'فمن أظلم',
  'إليه يرد', 'حم', 'قال فما خطبكم', 'قد سمع الله', 'تبارك الذي', 'عمّ يتساءلون',
];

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

/** فهرس الأحزاب الستين (كل جزء = حزبان) */
export interface HizbItem {
  hizb: number;
  juz: number;
  startPage: number;
}

export const HIZB_LIST: HizbItem[] = Array.from({ length: 60 }, (_, idx) => {
  const hizb = idx + 1;
  const juz = Math.floor(idx / 2) + 1;
  const range = JUZ_RANGES[juz - 1];
  const isSecondHalf = idx % 2 === 1;
  const startPage = isSecondHalf ? Math.floor((range.startPage + range.endPage) / 2) + 1 : range.startPage;
  return { hizb, juz, startPage };
});

/** السور والآيات المأثورة للوصول السريع بضغطة واحدة */
export interface QuickSurahLink {
  id: string;
  label: string;
  subtitle: string;
  page: number;
  verseKey?: string;
}

export const QUICK_SURAHS: QuickSurahLink[] = [
  { id: 'kahf', label: 'سورة الكهف', subtitle: 'نور يوم الجمعة', page: 293, verseKey: '18:1' },
  { id: 'mulk', label: 'سورة الملك', subtitle: 'المانعة قبل النوم', page: 562, verseKey: '67:1' },
  { id: 'kursi', label: 'آية الكرسي', subtitle: 'البقرة ٢٥٥', page: 42, verseKey: '2:255' },
  { id: 'yasin', label: 'سورة يس', subtitle: 'ص ٤٤٠', page: 440, verseKey: '36:1' },
  { id: 'waqiah', label: 'سورة الواقعة', subtitle: 'ص ٥٣٤', page: 534, verseKey: '56:1' },
  { id: 'rahman', label: 'سورة الرحمن', subtitle: 'ص ٥٣١', page: 531, verseKey: '55:1' },
  { id: 'sajdah', label: 'سورة السجدة', subtitle: 'ص ٤١٥', page: 415, verseKey: '32:1' },
];

export interface KhatmaPlan {
  id: string;
  title: string;
  subtitle: string;
  pagesPerWird: number;
}

export const KHATMA_PLANS: KhatmaPlan[] = [
  { id: 'sahaba', title: 'ختمة الصحابة (٧ أيام)', subtitle: 'حزب ونصف تقريبًا / يوم', pagesPerWird: 20 },
  { id: 'month', title: 'ختمة في شهر', subtitle: 'جزء كامل (٢٠ صفحة/يوم)', pagesPerWird: 20 },
  { id: 'two_months', title: 'ختمة في شهرين', subtitle: 'نصف جزء (١٠ صفحات/يوم)', pagesPerWird: 10 },
  { id: 'quarter', title: 'ختمة في ٣ أشهر', subtitle: '٧ صفحات يوميًا', pagesPerWird: 7 },
  { id: 'steady', title: 'ورد يومي متوازن', subtitle: '٤ صفحات يوميًا', pagesPerWird: 4 },
  { id: 'light', title: 'ورد خفيف ميسّر', subtitle: 'صفحتان يوميًا', pagesPerWird: 2 },
];

/** آيات مختارة لبطاقة «آية اليوم» — تتبدل تلقائيًا حسب تاريخ اليوم */
export interface DailyVerse {
  verseKey: string;
  surahName: string;
  ayahNumber: number;
  page: number;
  text: string;
}

export const DAILY_VERSES: DailyVerse[] = [
  { verseKey: '13:28', surahName: 'الرعد', ayahNumber: 28, page: 252, text: 'أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ' },
  { verseKey: '94:5', surahName: 'الشرح', ayahNumber: 5, page: 596, text: 'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا' },
  { verseKey: '2:186', surahName: 'البقرة', ayahNumber: 186, page: 28, text: 'وَإِذَا سَأَلَكَ عِبَادِى عَنِّى فَإِنِّى قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ ٱلدَّاعِ إِذَا دَعَانِ' },
  { verseKey: '65:3', surahName: 'الطلاق', ayahNumber: 3, page: 558, text: 'وَمَن يَتَوَكَّلْ عَلَى ٱللَّهِ فَهُوَ حَسْبُهُۥ ۚ إِنَّ ٱللَّهَ بَـٰلِغُ أَمْرِهِۦ' },
  { verseKey: '39:53', surahName: 'الزمر', ayahNumber: 53, page: 464, text: 'قُلْ يَـٰعِبَادِىَ ٱلَّذِينَ أَسْرَفُوا۟ عَلَىٰٓ أَنفُسِهِمْ لَا تَقْنَطُوا۟ مِن رَّحْمَةِ ٱللَّهِ' },
  { verseKey: '17:9', surahName: 'الإسراء', ayahNumber: 9, page: 283, text: 'إِنَّ هَـٰذَا ٱلْقُرْءَانَ يَهْدِى لِلَّتِى هِىَ أَقْوَمُ' },
  { verseKey: '14:7', surahName: 'إبراهيم', ayahNumber: 7, page: 256, text: 'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ' },
  { verseKey: '2:286', surahName: 'البقرة', ayahNumber: 286, page: 49, text: 'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا' },
  { verseKey: '29:69', surahName: 'العنكبوت', ayahNumber: 69, page: 404, text: 'وَٱلَّذِينَ جَـٰهَدُوا۟ فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا' },
  { verseKey: '3:159', surahName: 'آل عمران', ayahNumber: 159, page: 71, text: 'فَإِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى ٱللَّهِ ۚ إِنَّ ٱللَّهَ يُحِبُّ ٱلْمُتَوَكِّلِينَ' },
];

export function getVerseOfTheDay(): DailyVerse {
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)
  );
  return DAILY_VERSES[dayOfYear % DAILY_VERSES.length];
}

/** التفاسير والترجمات المتاحة */
export type TafsirSourceId = 'muyassar' | 'saadi' | 'ibn_kathir' | 'jalalayn' | 'en_sahih';

export interface TafsirOption {
  id: TafsirSourceId;
  label: string;
  lang: 'ar' | 'en';
}

export const TAFSIR_OPTIONS: TafsirOption[] = [
  { id: 'muyassar', label: 'التفسير الميسّر', lang: 'ar' },
  { id: 'saadi', label: 'تفسير السعدي', lang: 'ar' },
  { id: 'ibn_kathir', label: 'تفسير ابن كثير', lang: 'ar' },
  { id: 'jalalayn', label: 'تفسير الجلالين', lang: 'ar' },
  { id: 'en_sahih', label: 'الترجمة الإنجليزية (Saheeh)', lang: 'en' },
];

/** الفواصل المرجعية الملوّنة */
export interface BookmarkSlotMeta {
  id: 'wird' | 'hifz' | 'qiyam' | 'tadabbur';
  label: string;
  color: string;
}

export const BOOKMARK_SLOTS: BookmarkSlotMeta[] = [
  { id: 'wird', label: 'فاصل الورد', color: '#15803d' },
  { id: 'hifz', label: 'فاصل الحفظ', color: '#c59b38' },
  { id: 'qiyam', label: 'فاصل القيام', color: '#2563eb' },
  { id: 'tadabbur', label: 'فاصل التدبّر', color: '#9f1239' },
];

/** ألوان تظليل الآيات (Highlights) */
export type HighlightColor = 'gold' | 'emerald' | 'sky' | 'rose';

export const HIGHLIGHT_COLORS: { id: HighlightColor; label: string; hex: string }[] = [
  { id: 'gold', label: 'ذهبي (تدبّر)', hex: '#d4a72c' },
  { id: 'emerald', label: 'زمردي (بشارة)', hex: '#1e9e62' },
  { id: 'sky', label: 'سماوي (دعاء)', hex: '#2b82c9' },
  { id: 'rose', label: 'وردي (مراجعة)', hex: '#c84b6b' },
];

/** أوسمة الإنجاز والتحفيز */
export interface Achievement {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
}

export function computeAchievements(params: {
  readPages: number;
  completedWirds: number;
  bestStreak: number;
  khatmaCount: number;
  favoritesCount: number;
}): Achievement[] {
  return [
    { id: 'first_wird', title: 'الخطوة الأولى', desc: 'إتمام أول ورد قرآني', unlocked: params.completedWirds >= 1 },
    { id: 'streak_7', title: 'أسبوع الثبات', desc: '٧ أيام متتالية من القراءة', unlocked: params.bestStreak >= 7 },
    { id: 'streak_30', title: 'مواظب الشهر', desc: '٣٠ يومًا متتاليًا بلا انقطاع', unlocked: params.bestStreak >= 30 },
    { id: 'juz_1', title: 'إتمام جزء كامل', desc: 'قراءة ٢٠ صفحة أو أكثر', unlocked: params.readPages >= 20 || params.khatmaCount >= 1 },
    { id: 'half_khatma', title: 'منتصف المصحف', desc: 'بلوغ ٣٠٢ صفحة من الختمة', unlocked: params.readPages >= 302 || params.khatmaCount >= 1 },
    { id: 'khatma_1', title: 'تاج الختمة', desc: 'إتمام ختمة كاملة (٦٠٤ صفحات)', unlocked: params.khatmaCount >= 1 },
    { id: 'tadabbur_5', title: 'أهل التدبّر', desc: 'حفظ ٥ آيات في مفكرة التدبّر', unlocked: params.favoritesCount >= 5 },
  ];
}
