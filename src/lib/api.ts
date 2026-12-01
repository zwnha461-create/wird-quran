// ─── جلب نص الصفحات والتفسير من واجهة Quran.com (v4) و AlQuran Cloud ───────────

export interface ApiWord {
  position: number;
  text_uthmani: string;
  audio_url: string | null;
  char_type_name: string; // 'word' | 'end' | ...
  location: string;
}

export interface ApiVerse {
  id: number;
  verse_number: number;
  verse_key: string; // "34:50"
  chapter_id: number;
  page_number: number;
  text_uthmani: string;
  words: ApiWord[];
}

export interface ChapterInfo {
  id: number;
  name_arabic: string;
  bismillah_pre: boolean;
  verses_count?: number;
  revelation_place?: string;
  pages?: [number, number];
}

/**
 * مسار مقطع نطق الكلمة يُبنى من موضع الكلمة (سورة:آية:موضع) مباشرة —
 * لا من رقم الملف في حقل audio_url القادم من الـAPI، لأن ذلك الرقم يحسب
 * علامات الوقف مقاطعَ مستقلة فيُزيح كل كلمة بعد أول علامة وقف إلى مقطع جارتها.
 */
export function wordAudioPath(chapterId: number, verseNumber: number, position: number): string {
  const s = String(chapterId).padStart(3, '0');
  const a = String(verseNumber).padStart(3, '0');
  const p = String(position).padStart(3, '0');
  return `wbw/${s}_${a}_${p}.mp3`;
}

export interface PageData {
  page: number;
  verses: ApiVerse[];
  wordsVerified: boolean;
}

const API_BASE = 'https://api.quran.com/api/v4';
export const WORD_AUDIO_BASE = 'https://audio.qurancdn.com/';

const pageCache = new Map<number, PageData>();
const tafsirCache = new Map<string, { source: string; text: string }>();
let chaptersCache: ChapterInfo[] | null = null;

function normalizeForCompare(s: string): string {
  return s.replace(/[\sٰـۖ-ۭ]/g, '');
}

function verseWordsMatch(verse: ApiVerse): boolean {
  const words = verse.words.filter((w) => w.char_type_name === 'word');
  if (words.length === 0) return false;
  const ordered = [...words].sort((a, b) => a.position - b.position);
  for (let i = 0; i < ordered.length; i++) {
    if (ordered[i].position !== i + 1) return false;
  }
  const joined = ordered.map((w) => w.text_uthmani).join('');
  return normalizeForCompare(joined) === normalizeForCompare(verse.text_uthmani);
}

export async function fetchPage(page: number): Promise<PageData> {
  const cached = pageCache.get(page);
  if (cached) return cached;

  const url =
    `${API_BASE}/verses/by_page/${page}?words=true&per_page=50` +
    `&word_fields=text_uthmani,location,audio_url` +
    `&fields=text_uthmani,chapter_id,verse_key`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { verses: ApiVerse[] };
  const verses = (json.verses || []).slice().sort((a, b) => a.id - b.id);
  if (verses.length === 0) throw new Error('صفحة فارغة');

  const wordsVerified = verses.every(verseWordsMatch);
  const data: PageData = { page, verses, wordsVerified };
  pageCache.set(page, data);
  return data;
}

export async function fetchChapters(): Promise<ChapterInfo[]> {
  if (chaptersCache) return chaptersCache;
  const res = await fetch(`${API_BASE}/chapters?language=ar`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { chapters: ChapterInfo[] };
  chaptersCache = json.chapters || [];
  return chaptersCache;
}

export function chapterName(chapters: ChapterInfo[], id: number): string {
  return chapters.find((c) => c.id === id)?.name_arabic ?? '';
}

export async function fetchVersePage(chapterId: number, verseNumber: number): Promise<number> {
  const res = await fetch(`${API_BASE}/verses/by_key/${chapterId}:${verseNumber}?fields=page_number`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { verse: { page_number: number } };
  if (!json.verse?.page_number) throw new Error('آية غير موجودة');
  return json.verse.page_number;
}

/** جلب التفسير الميسّر لأي آية مع تخزين مؤقت وبديل احتياطي */
export async function fetchTafsir(verseKey: string): Promise<{ source: string; text: string }> {
  const cached = tafsirCache.get(verseKey);
  if (cached) return cached;

  // المصدر الأول: AlQuran Cloud (التفسير الميسّر — نص عربي نظيف بدون وسوم HTML)
  try {
    const res = await fetch(`https://api.alquran.cloud/v1/ayah/${verseKey}/ar.muyassar`);
    if (res.ok) {
      const json = (await res.json()) as { data?: { text?: string } };
      const text = json.data?.text?.trim();
      if (text) {
        const entry = { source: 'التفسير الميسّر', text };
        tafsirCache.set(verseKey, entry);
        return entry;
      }
    }
  } catch {
    // ننتقل للمصدر الاحتياطي
  }

  // المصدر الاحتياطي: Quran.com v4 (التفسير الميسّر id=16)
  const fallbackRes = await fetch(`${API_BASE}/tafsirs/16/by_ayah/${verseKey}`);
  if (!fallbackRes.ok) throw new Error(`HTTP ${fallbackRes.status}`);
  const fallbackJson = (await fallbackRes.json()) as { tafsir?: { text?: string } };
  const clean = (fallbackJson.tafsir?.text ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) throw new Error('التفسير غير متوفر لهذه الآية');
  const entry = { source: 'التفسير الميسّر', text: clean };
  tafsirCache.set(verseKey, entry);
  return entry;
}

export interface SearchHit {
  verseKey: string;
  chapterId: number;
  verseNumber: number;
  text: string;
}

export async function searchVerses(query: string): Promise<SearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(q)}&size=20&page=1&language=ar`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    search?: {
      results?: {
        verse_key: string;
        verse_id?: number;
        text?: string;
        highlighted?: string;
      }[];
    };
  };
  const results = json.search?.results ?? [];
  return results
    .map((r) => {
      const [s, a] = r.verse_key.split(':').map(Number);
      const plain = (r.text ?? '').replace(/<[^>]+>/g, '');
      return { verseKey: r.verse_key, chapterId: s, verseNumber: a, text: plain };
    })
    .filter((h) => Number.isFinite(h.chapterId) && Number.isFinite(h.verseNumber));
}
