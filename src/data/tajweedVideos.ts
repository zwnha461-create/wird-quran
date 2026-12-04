// ─── مقاطع مرئية لكل درس — من كورس «التجويد المصوَّر» للدكتور أيمن رشدي سويد ───
// سلسلة تلفزيونية مصوَّرة باللوحات التعليمية (مقرأة جامع الملك خالد بالرياض)،
// موزَّعة هنا على دروس الأكاديمية بحسب الموضوع. المقاطع تُعرض مضمّنة من يوتيوب.

export interface TajweedVideo {
  /** عنوان الحلقة كما سيظهر للطالب */
  title: string;
  /** معرّف فيديو يوتيوب */
  youtubeId: string;
  /** ملاحظة توجيهية قصيرة (موضع الموضوع داخل الحلقة مثلًا) */
  note?: string;
}

export const TAJWEED_VIDEO_COURSE = {
  name: 'التجويد المصوَّر',
  teacher: 'د. أيمن رشدي سويد',
  playlistUrl: 'https://www.youtube.com/playlist?list=PLCTifDArWwqJud0hfGmqG7OaPPwljvnCF',
} as const;

// ─── نسخ محفوظة داخل الموقع نفسه (ملفات MP4 في public/videos) ───
// أهم حلقة من كل مستوى، مضغوطة ومستضافة داخل الموقع: تُشغَّل من نفس النطاق،
// وتُخزَّن في كاش «wird-videos-v1» بعد أول تشغيل لتعمل لاحقًا بدون إنترنت.

export interface LocalTajweedVideo {
  /** عنوان الحلقة كما سيظهر للطالب */
  title: string;
  /** اسم الملف داخل public/videos */
  file: string;
  /** الحجم التقريبي بالميجابايت */
  sizeMb: number;
  /** ملاحظة توجيهية قصيرة */
  note?: string;
}

export const LOCAL_VIDEOS: Record<string, LocalTajweedVideo> = {
  'l1-intro': {
    title: 'الحلقة ١ — مقدمة في علم التجويد',
    file: 'l1-intro.mp4',
    sizeMb: 25,
    note: 'أهم حلقة في المستوى الأول (التأسيس)',
  },
  'l2-izhar': {
    title: 'الحلقة ٢٥ — أحكام النون الساكنة والتنوين',
    file: 'l2-izhar.mp4',
    sizeMb: 25,
    note: 'أهم حلقة في المستوى الثاني — تجمع الإظهار والإدغام والقلب',
  },
  'l3-tabii': {
    title: 'الحلقة ٢٧ — المدود: تعريف المد وأنواعه',
    file: 'l3-tabii.mp4',
    sizeMb: 25,
    note: 'أهم حلقة في المستوى الثالث — بوابة المدود كلها',
  },
  'l4-jawf-halq': {
    title: 'المخارج الرئيسة للحروف العربية',
    file: 'l4-jawf-halq.mp4',
    sizeMb: 24,
    note: 'أهم حلقة في المستوى الرابع — المخارج الخمسة كاملة',
  },
  'l5-tafkheem': {
    title: 'الحلقة ١١ — حكم الألف واللام والراء',
    file: 'l5-tafkheem.mp4',
    sizeMb: 24,
    note: 'أهم حلقة في المستوى الخامس — الألف ولام الجلالة والراء',
  },
  'l6-waqf': {
    title: 'الحلقة ١٩ — الوقف والابتداء',
    file: 'l6-waqf.mp4',
    sizeMb: 25,
    note: 'أهم حلقة في المستوى السادس — أساس الوقف والابتداء',
  },
};

export const LESSON_VIDEOS: Record<string, TajweedVideo[]> = {
  // ─── المستوى الأول: التأسيس ───
  'l1-intro': [
    { title: 'الحلقة ١ — مقدمة في علم التجويد', youtubeId: 'H6WTnSZ6G-0' },
    { title: 'الحلقة ٢ — مقدمة في علم التجويد (٢)', youtubeId: 'ChtM254qsdU' },
    { title: 'الحلقة ١٨ — إتمام الحركات', youtubeId: '-LxbHpJs9bw', note: 'أساس الأداء الصحيح للحركات' },
  ],
  'l1-basmalah': [
    { title: 'التعوّذ والبسملة', youtubeId: 'IhZmo-1Ys6M' },
    { title: 'بدء تلاوة القرآن الكريم', youtubeId: 'X3hyodRJEPs', note: 'أوجه البدء والوصل عمليًا' },
  ],
  'l1-ghunnah': [
    { title: 'النون والميم المشددتان', youtubeId: 'AGdpdqaSl2M' },
    { title: 'الحلقة ١٦ — الغنة من حيث كونها صفة', youtubeId: 'I3-IOD49WgE' },
  ],
  'l1-qalqalah': [
    { title: 'الحلقة ١٣ — صفات الحروف: القلقلة', youtubeId: 'KgotHP9a7-o' },
  ],

  // ─── المستوى الثاني: النون الساكنة والتنوين والميم واللامات ───
  'l2-izhar': [
    {
      title: 'الحلقة ٢٥ — أحكام النون الساكنة والتنوين',
      youtubeId: 'LYOO-6f3s0U',
      note: 'الإظهار يبدأ من الدقيقة ٤ تقريبًا',
    },
  ],
  'l2-idgham': [
    {
      title: 'الحلقة ٢٥ — أحكام النون الساكنة والتنوين',
      youtubeId: 'LYOO-6f3s0U',
      note: 'الإدغام يبدأ من الدقيقة ٧:٣٠ تقريبًا',
    },
  ],
  'l2-iqlab': [
    {
      title: 'الحلقة ٢٥ — أحكام النون الساكنة والتنوين',
      youtubeId: 'LYOO-6f3s0U',
      note: 'القلب (الإقلاب) يبدأ من الدقيقة ٢١:٥٢ تقريبًا',
    },
  ],
  'l2-ikhfa': [
    { title: 'الحلقة ٢٦ — أحكام النون الساكنة والتنوين: الإخفاء', youtubeId: '1mydlMCh9eg' },
    { title: 'الحلقة ٢٥ — أحكام النون الساكنة والتنوين', youtubeId: 'LYOO-6f3s0U' },
  ],
  'l2-meem': [
    { title: 'الحلقة ٢٤ — أحكام الميم الساكنة (الإدغام والإخفاء والإظهار)', youtubeId: 'gyrtmirqn_M' },
  ],
  'l2-lamat': [
    { title: 'الحلقة ١١ — حكم الألف واللام والراء', youtubeId: 'MTkmsbjK0Tc' },
  ],

  // ─── المستوى الثالث: المدود ───
  'l3-tabii': [
    { title: 'الحلقة ٢٩ — المد الطبيعي', youtubeId: 'd_W1cbLbwM0' },
    { title: 'الحلقة ٢٧ — المدود: تعريف المد وأنواعه', youtubeId: '3tL5YYdjnTw' },
    { title: 'الحلقة ٩ — قياس أزمنة الحروف الصحيحة', youtubeId: 'AZSlZoUfS9Y', note: 'ميزان زمن الحرف والحركة' },
  ],
  'l3-hamz': [
    {
      title: 'الحلقة ٣٠ — المد الجائز المنفصل والواجب المتصل',
      youtubeId: 'VVoZxsr8uiQ',
      note: 'المتصل يبدأ من الدقيقة ١٢:١٧ تقريبًا',
    },
  ],
  'l3-sukoon': [
    { title: 'الحلقة ٣٣ — المد العارض للسكون', youtubeId: 'lbDV5QSj_vY' },
    { title: 'الحلقة ١٥ — صفات الحروف: اللين', youtubeId: 'OJDGrpOFyw8', note: 'لمدّ اللين: أول الحلقة' },
  ],
  'l3-lazim': [
    { title: 'الحلقة ٣١ — الحروف المقطعة في أوائل السور (١)', youtubeId: '5za4w-bg6-U' },
    { title: 'الحلقة ٣٢ — الحروف المقطعة في أوائل السور (٢)', youtubeId: 'JWjyU5irlF4' },
  ],
  'l3-aqwa': [
    { title: 'الحلقة ٣٤ — قاعدة أقوى السببين', youtubeId: '1P32Jelgu0A' },
    { title: 'الحلقة ٢٨ — قياس أزمنة المدود', youtubeId: 'bfbB-YxuDpw' },
  ],

  // ─── المستوى الرابع: المخارج والصفات ───
  'l4-jawf-halq': [
    { title: 'الحلقة ٣ — مخارج الحروف: الجوف', youtubeId: 'Es_a0IGHofc' },
    { title: 'الحلقة ٤ — مخارج الحروف: الحلق', youtubeId: '2BFpfzbBBVo' },
  ],
  'l4-lisan': [
    { title: 'الحلقة ٥ — مخارج الحروف: اللسان (١)', youtubeId: 'vwaWWcV0Z5M' },
    { title: 'الحلقة ٦ — مخارج الحروف: اللسان (٢)', youtubeId: '8zIZQkaySyQ' },
  ],
  'l4-shafatan': [
    {
      title: 'المخارج الرئيسة للحروف العربية',
      youtubeId: 'd0DAqII_sV4',
      note: 'المخارج الخمسة — وفيها الشفتان والخيشوم',
    },
    { title: 'مخارج الحروف العربية (شامل)', youtubeId: 'Di4fUBoPbGA' },
  ],
  'l4-sifat-1': [
    { title: 'الحلقة ٧ — الصفات المتضادة (الهمس والجهر…)', youtubeId: 'aYO2mrrHqPo' },
    { title: 'الحلقة ٨ — الشدة والرخاوة والبينية', youtubeId: '5q5rI3qBLx0' },
    { title: 'الحلقة ١٠ — الاستعلاء والاستفال', youtubeId: 'xh_MHe1YOdA' },
    { title: 'الحلقة ١٢ — الإطباق والانفتاح', youtubeId: 'Ydo53V1V1V8' },
  ],
  'l4-sifat-2': [
    {
      title: 'الحلقة ١٥ — اللين والانحراف والتكرير والتفشي والاستطالة',
      youtubeId: 'OJDGrpOFyw8',
    },
    {
      title: 'الحلقة ١٢ — الإطباق والانفتاح والصفير',
      youtubeId: 'Ydo53V1V1V8',
      note: 'الصفير يبدأ من الدقيقة ٧:٥٠ تقريبًا',
    },
  ],

  // ─── المستوى الخامس: التفخيم والترقيق وعلاقات الحروف ───
  'l5-tafkheem': [
    {
      title: 'الحلقة ١٠ — الاستعلاء والاستفال ومراتب التفخيم',
      youtubeId: 'xh_MHe1YOdA',
      note: 'مراتب التفخيم تبدأ من الدقيقة ٨:١٧ تقريبًا',
    },
    { title: 'الحلقة ١١ — حكم الألف واللام والراء', youtubeId: 'MTkmsbjK0Tc', note: 'الألف ولام الجلالة' },
  ],
  'l5-raa': [
    { title: 'الحلقة ١١ — حكم الألف واللام والراء', youtubeId: 'MTkmsbjK0Tc', note: 'موضوع الحلقة يشمل أحكام الراء' },
  ],
  'l5-relations': [
    { title: 'الحلقة ٢٢ — الحرفان الملتقيان (المتماثلان والمتجانسان)', youtubeId: 'Z9hDuv7DYMQ' },
    { title: 'الحلقة ٢٣ — الحرفان المتقاربان', youtubeId: 'LMtDtKjEAzI' },
    { title: 'الحلقة ٣٥ — التقاء الساكنين', youtubeId: 'MEuYX35zBEc' },
  ],
  'l5-hamza': [
    { title: 'همزة الوصل', youtubeId: 'efXcoir-1xc' },
    { title: 'الحلقة ٤١ — همزة القطع', youtubeId: 'rySLUV_lcgU' },
  ],

  // ─── المستوى السادس: الوقف والابتداء وخاص حفص ───
  'l6-waqf': [
    { title: 'الحلقة ١٩ — الوقف والابتداء', youtubeId: 'tOW9ZVAI0eU' },
    { title: 'الحلقة ٢٠ — الوقف والابتداء: تنبيهات', youtubeId: 'bteuCHz-mRM' },
    { title: 'الحلقة ٤٢ — مراحل تطور وكتابة المصحف الشريف', youtubeId: 'cHDr7oV02nc', note: 'لعلامات المصحف وضبطه' },
  ],
  'l6-rawm-ishmam': [
    { title: 'الحلقة ٣٨ — الرَّوم والإشمام', youtubeId: '9MS2pHBYU_s' },
    { title: 'الحلقة ٣٩ — ما لا يجوز فيه الروم والإشمام', youtubeId: 'QBa2UXeN-TE' },
  ],
  'l6-hafs-special': [
    { title: 'الحلقة ٣٧ — كلمات قرآنية لها وضع خاص على رواية حفص', youtubeId: 'qBWCZZWsz7I' },
    { title: 'تسهيل الهمز (أبحاث متفرقة)', youtubeId: 'e4DzhrZyOsE' },
    { title: 'الحلقة ٣٦ — أبحاث متفرقة: الإمالة والنبر', youtubeId: 'hLbqfHzw_kI' },
    { title: 'الحلقة ٤٠ — الألفات السبعة', youtubeId: 'WqudUBqqlZQ' },
  ],
  'l6-mastery': [
    { title: 'الحلقة ١٤ — نصائح لأهل القرآن الكريم', youtubeId: 'Y7Y7g3GIl7Y' },
    { title: 'الحلقة ١٧ — أبرز الأخطاء عند نطق حروف الهجاء', youtubeId: '_2RZIEq0t6s' },
    { title: 'الحلقة ٤٥ — حفظ القرآن الكريم', youtubeId: '0pVF5wcFOJ8', note: 'لمنهج التلقي والختمة المتقنة' },
  ],
};
