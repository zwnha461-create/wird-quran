// ─── ربط كلمات العرض بفهارس كلمات محرك Tilawa المرجعية (ref-v3) ─────────────
// منقول بمنطقه الحرفي من التطبيق المرجعي لمشروع Tilawa (web/frontend/src/lib/quran-words.ts):
// المحرك يعدّ كلمات مرجعه العثماني، ونص العرض عندنا من Quran.com — يتطابقان بعد هذه القواعد.

// علامات الوقف (ۖ … ۜ) وعلامة السجدة (۩) تلتصق بالكلمة التي قبلها ولا تُعدّ وحدها
const ATTACHED = /^[\u06D6-\u06DC\u06E9]{1,2}$/;
const RUB_EL_HIZB = '\u06DE';
const BISMILLAH_WORDS = 4;

/** كلمات الآية كما يعدّها مرجع المحرك */
export function splitDisplayWords(text: string, surah: number, ayah: number): string[] {
  const out: string[] = [];
  for (const token of text.replace(/\uFEFF/g, '').split(/\s+/)) {
    if (!token || token === RUB_EL_HIZB) continue;
    if (ATTACHED.test(token) && out.length) out[out.length - 1] += ` ${token}`;
    else out.push(token);
  }
  // نصوص Quran.com لا تُضمّن البسملة في الآية ١ (تأتي منفصلة)، لكن نبقي القاعدة احترازًا كما في المرجع:
  // البسملة المُدمجة في مطلع السورة (عدا ١ و٩) لا تُعدّ من كلمات الآية الأولى عند المحرك.
  if (ayah === 1 && surah !== 1 && surah !== 9 && out.length > BISMILLAH_WORDS) {
    // لا نقطع إلا إذا بدأ النص فعلًا بالبسملة (نصوص quran.json المرجعية)؛ نصوص API عندنا تبدأ بالآية نفسها.
    const head = out.slice(0, BISMILLAH_WORDS).join(' ');
    if (head.includes('بِسْمِ') || head.includes('بسم')) return out.slice(BISMILLAH_WORDS);
  }
  return out;
}

/** آيات تُكتب فيها «بعدما» كلمة واحدة في العرض وكلمتين في المرجع */
const MERGED: Record<string, number> = { '2:181': 3, '8:6': 4, '13:37': 8 };

/** فهرس كلمة العرض (0-based) المقابل لكلمة مرجعية (1-based) */
export function displayIndex(surah: number, ayah: number, word: number): number {
  const merged = MERGED[`${surah}:${ayah}`];
  return merged !== undefined && word > merged ? word - 2 : word - 1;
}
