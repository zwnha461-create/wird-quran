// ─── أنواع ومنهج أكاديمية التجويد — رواية حفص عن عاصم (طريق الشاطبية) ──────────

export interface TajweedRulePoint {
  title: string;
  detail: string;
  letters?: string[];
  harakat?: string;
}

export interface TajweedExample {
  /** نص الآية أو المقطع القرآني بالرسم العثماني */
  text: string;
  /** الجزء المميّز الذي يقع فيه الحكم لتلوينه بصريًا */
  highlight: string;
  /** شرح تطبيقي مختصر لموضع الحكم */
  note: string;
  surah: number;
  ayah: number;
  surahName: string;
  page: number;
}

export interface TajweedQuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TajweedLesson {
  id: string;
  order: number;
  levelId: string;
  title: string;
  subtitle: string;
  durationMin: number;
  colorTag: string;
  summary: string;
  keyLetters?: string[];
  rules: TajweedRulePoint[];
  howToArticulate: string;
  commonMistakes: string[];
  poem?: {
    source: 'تحفة الأطفال' | 'المقدمة الجزرية';
    lines: string[];
  };
  examples: TajweedExample[];
  quiz: TajweedQuizQuestion[];
}

export interface TajweedLevel {
  id: string;
  number: number;
  title: string;
  badge: string;
  description: string;
  accentHex: string;
  lessons: TajweedLesson[];
}

export interface MakhrajZone {
  id: 'jawf' | 'halq' | 'lisan' | 'shafatan' | 'khayshum';
  name: string;
  englishName: string;
  countLabel: string;
  color: string;
  summary: string;
  subMakharij: {
    title: string;
    letters: string[];
    tip: string;
  }[];
}

export const MAKHARIJ_ZONES: MakhrajZone[] = [
  {
    id: 'jawf',
    name: 'الجوف',
    englishName: 'Al-Jawf (Oral & Pharyngeal Cavity)',
    countLabel: 'مخرج واحد مقدَّر (٣ حروف مدّية)',
    color: '#2563eb',
    summary: 'الخلاء الممتد داخل الحلق والفم، وتخرج منه حروف المد الثلاثة وينتهي صوتها بانقطاع الهواء.',
    subMakharij: [
      {
        title: 'حروف المد الثلاثة',
        letters: ['ا (ساكنة قبلها فتح)', 'و (ساكنة قبلها ضم)', 'ي (ساكنة قبلها كسر)'],
        tip: 'افتح الفم في الألف، وضمّ الشفتين في الواو، واخفض الفك السفلي في الياء دون خلط الصوت بغنة الخيشوم.',
      },
    ],
  },
  {
    id: 'halq',
    name: 'الحلق',
    englishName: 'Al-Halq (Throat)',
    countLabel: '٣ مخارج فرعية (٦ حروف)',
    color: '#0d9488',
    summary: 'الممر الواقع بين الحنجرة وجذر اللسان، وهو مخرج حروف الإظهار الحلقي الستة.',
    subMakharij: [
      {
        title: 'أقصى الحلق (منطقة الأوتار الصوتية)',
        letters: ['ء', 'هـ'],
        tip: 'الهمزة تخرج بانطباق الأوتار الصوتية، والهاء بانفتاحها مع جريان النفس بسلاسة دون تكلّف.',
      },
      {
        title: 'وسط الحلق (منطقة لسان المزمار)',
        letters: ['ع', 'ح'],
        tip: 'أرجِع لسان المزمار برفق نحو الجدار الخلفي للحلق؛ فالعين مجهورة متوسطة والحاء مهموسة رخوة صافية.',
      },
      {
        title: 'أدنى الحلق (جذر اللسان مع الحنك اللحمي)',
        letters: ['غ', 'خ'],
        tip: 'مخرجهما الأقرب للفم؛ حافظ على تفخيمهما وتجنب المبالغة في الشخير عند نطق الخاء.',
      },
    ],
  },
  {
    id: 'lisan',
    name: 'اللسان',
    englishName: 'Al-Lisan (Tongue)',
    countLabel: '١٠ مخارج فرعية (١٨ حرفًا)',
    color: '#1f4e46',
    summary: 'أوسع المخارج العامة وأغناها بالحروف، ويتوزع بين أقصى اللسان ووسطه وحافتيه وطرفه.',
    subMakharij: [
      {
        title: 'أقصى اللسان',
        letters: ['ق', 'ك'],
        tip: 'القاف مع الحنك اللحمي (الرخو)، والكاف أسفلها قليلًا مع التقاء الحنك اللحمي والعظمي.',
      },
      {
        title: 'وسط اللسان مع الحنك الأعلى',
        letters: ['ج', 'ش', 'ي (غير مدية)'],
        tip: 'أحكم إغلاق مخرج الجيم لمنع تعطيشها الرخو، وأطلق التفشي في الشين.',
      },
      {
        title: 'حافتا اللسان',
        letters: ['ض', 'ل'],
        tip: 'الضاد من إحدى حافتي اللسان أو كلتيهما مع الأضراس العليا مع استطالة؛ واللام من أدنى الحافة إلى منتهى الطرف.',
      },
      {
        title: 'طرف اللسان (النطعية، الأسلية، اللثوية، الذلقية)',
        letters: ['ن', 'ر', 'ط', 'د', 'ت', 'ص', 'ز', 'س', 'ظ', 'ذ', 'ث'],
        tip: 'تنوّع دقيق في موضع التقاء طرف اللسان مع اللثة أو أصول الثنايا العليا أو أطرافها.',
      },
    ],
  },
  {
    id: 'shafatan',
    name: 'الشفتان',
    englishName: 'Ash-Shafatan (Lips)',
    countLabel: 'مخرجان فرعيان (٤ حروف)',
    color: '#b6894a',
    summary: 'تخرج منهما أربعة حروف شفوية بالانطباق أو الانضمام أو تلامس باطن الشفة السفلى بأطراف الثنايا.',
    subMakharij: [
      {
        title: 'باطن الشفة السفلى مع أطراف الثنايا العليا',
        letters: ['ف'],
        tip: 'حرف مهموس رخو يجري فيه النفس والصوت بلطف عند ملامسة أطراف الأسنان العليا لباطن الشفة السفلى.',
      },
      {
        title: 'الشفتان معًا',
        letters: ['ب', 'م', 'و (غير مدية)'],
        tip: 'الباء والميم بانطباق الشفتين (والميم تصحبها غنة)، والواو غير المدية بانضمام الشفتين إلى الأمام مع فرجة صغيرة.',
      },
    ],
  },
  {
    id: 'khayshum',
    name: 'الخيشوم',
    englishName: 'Al-Khayshum (Nasal Passage)',
    countLabel: 'مخرج واحد (صفة الغنة)',
    color: '#9333ea',
    summary: 'أقصى الأنف المنجذب إلى داخل الفم، وتخرج منه الغنة المصاحبة للنون والميم في أحوالهما.',
    subMakharij: [
      {
        title: 'صوت الغنة المركّب في جسم النون والميم',
        letters: ['نّ', 'مّ', 'إدغام بغنة', 'إقلاب', 'إخفاء'],
        tip: 'اختبر صحة الغنة بإغلاق الأنف بلطف: إذا انحبس الصوت دلّ على خروجها من الخيشوم الصحيح.',
      },
    ],
  },
];

export interface TajweedColorGuideItem {
  id: string;
  name: string;
  colorHex: string;
  rule: string;
  sample: string;
  surah: number;
  ayah: number;
  surahName: string;
}

export const TAJWEED_COLOR_GUIDE: TajweedColorGuideItem[] = [
  {
    id: 'ghunnah',
    name: 'الغنة والإخفاء والإدغام بغنة',
    colorHex: '#15803d',
    rule: 'صوت أغنّ يخرج من الخيشوم بمقدار حركتين في النون والميم المشددتين والإخفاء والإدغام بغنة.',
    sample: 'إِنَّ اللَّهَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    surah: 2,
    ayah: 20,
    surahName: 'البقرة',
  },
  {
    id: 'qalqalah',
    name: 'القلقلة (قطب جد)',
    colorHex: '#0284c7',
    rule: 'اضطراب الحرف الساكن في مخرجه عند النطق به حتى يُسمع له نبرة قوية دون ميل لحركة.',
    sample: 'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ',
    surah: 112,
    ayah: 1,
    surahName: 'الإخلاص',
  },
  {
    id: 'madd_lazim',
    name: 'المد اللازم (٦ حركات)',
    colorHex: '#b91c1c',
    rule: 'أن يأتي بعد حرف المد سكون أصلي ثابت وصلًا ووقفًا؛ يُمدّ لزومًا ٦ حركات.',
    sample: 'وَلَا الضَّالِّينَ',
    surah: 1,
    ayah: 7,
    surahName: 'الفاتحة',
  },
  {
    id: 'madd_fari',
    name: 'المد المتصل والمنفصل (٤–٥ حركات)',
    colorHex: '#d97706',
    rule: 'أن يأتي بعد حرف المد همز في الكلمة نفسها (متصل) أو في بداية الكلمة التالية (منفصل).',
    sample: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
    surah: 110,
    ayah: 1,
    surahName: 'النصر',
  },
  {
    id: 'iqlab',
    name: 'الإقلاب (ميم صغيرة ۢ)',
    colorHex: '#7c3aed',
    rule: 'قلب النون الساكنة أو التنوين ميمًا مخفاة عند الباء مع غنة حركتين وتلامس شفتين لطيف.',
    sample: 'مِن بَعْدِ مَا جَاءَتْهُمُ الْبَيِّنَاتُ',
    surah: 2,
    ayah: 209,
    surahName: 'البقرة',
  },
  {
    id: 'idgham_no_ghunnah',
    name: 'الإدغام بغير غنة (ل، ر)',
    colorHex: '#64748b',
    rule: 'إدخال النون الساكنة أو التنوين في اللام أو الراء إدخالًا كاملًا بلا غنة.',
    sample: 'هُدًى لِّلْمُتَّقِينَ',
    surah: 2,
    ayah: 2,
    surahName: 'البقرة',
  },
];
