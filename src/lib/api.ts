// ─── واجهة البيانات القرآنية (Quran.com v4 + AlQuran Cloud + IndexedDB أوفلاين) ───

import { idbGetPage, idbGetTafsir, idbPutPage, idbPutTafsir } from './offlineDb';
import type { TafsirSourceId } from './quranMeta';

export interface ApiWord {
  position: number;
  text_uthmani: string;
  audio_url: string | null;
  char_type_name: string;
  location: string;
}

export interface ApiVerse {
  id: number;
  verse_number: number;
  verse_key: string;
  chapter_id: number;
  page_number: number;
  text_uthmani: string;
  text_uthmani_tajweed?: string;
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

/** جلب صفحة المصحف مع تخزين تلقائي في الذاكرة و IndexedDB للعمل أوفلاين */
export async function fetchPage(page: number): Promise<PageData> {
  const mem = pageCache.get(page);
  if (mem) return mem;

  const offline = await idbGetPage<PageData>(page);
  if (offline && offline.verses?.length > 0 && offline.verses[0].text_uthmani_tajweed !== undefined) {
    pageCache.set(page, offline);
    return offline;
  }

  const url =
    `${API_BASE}/verses/by_page/${page}?words=true&per_page=50` +
    `&word_fields=text_uthmani,location,audio_url` +
    `&fields=text_uthmani,text_uthmani_tajweed,chapter_id,verse_key`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { verses: ApiVerse[] };
    const verses = (json.verses || []).slice().sort((a, b) => a.id - b.id);
    if (verses.length === 0) throw new Error('صفحة فارغة');

    const wordsVerified = verses.every(verseWordsMatch);
    const data: PageData = { page, verses, wordsVerified };
    pageCache.set(page, data);
    void idbPutPage(page, data);
    return data;
  } catch (err) {
    if (offline && offline.verses?.length > 0) {
      pageCache.set(page, offline);
      return offline;
    }
    throw err;
  }
}

/** تحميل نطاق صفحات وحفظها في IndexedDB للقراءة بدون إنترنت */
export async function downloadPageRangeOffline(
  startPage: number,
  endPage: number,
  onProgress?: (done: number, total: number) => void
): Promise<number> {
  const total = Math.max(1, endPage - startPage + 1);
  let done = 0;
  for (let p = startPage; p <= endPage; p++) {
    try {
      await fetchPage(p);
    } catch {
      // نواصل بقية الصفحات
    }
    done++;
    onProgress?.(done, total);
  }
  return done;
}

export async function fetchChapters(): Promise<ChapterInfo[]> {
  if (chaptersCache) return chaptersCache;
  try {
    const raw = localStorage.getItem('wird-chapters-cache-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as ChapterInfo[];
      if (Array.isArray(parsed) && parsed.length === 114) {
        chaptersCache = parsed;
        return parsed;
      }
    }
  } catch {
    // تجاهل
  }
  const res = await fetch(`${API_BASE}/chapters?language=ar`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { chapters: ChapterInfo[] };
  chaptersCache = json.chapters || [];
  try {
    localStorage.setItem('wird-chapters-cache-v1', JSON.stringify(chaptersCache));
  } catch {
    // تجاهل
  }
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

/** جلب التفسير أو الترجمة من ٥ مصادر موثوقة مع تخزين محلي أوفلاين */
export async function fetchTafsir(
  verseKey: string,
  sourceId: TafsirSourceId = 'muyassar'
): Promise<{ source: string; text: string }> {
  const cacheKey = `${sourceId}:${verseKey}`;
  const mem = tafsirCache.get(cacheKey);
  if (mem) return mem;

  const offline = await idbGetTafsir<{ source: string; text: string }>(cacheKey);
  if (offline) {
    tafsirCache.set(cacheKey, offline);
    return offline;
  }

  let entry: { source: string; text: string } | null = null;

  if (sourceId === 'muyassar') {
    entry = await fetchAlQuranCloud(verseKey, 'ar.muyassar', 'التفسير الميسّر');
    if (!entry) entry = await fetchQuranComTafsir(verseKey, 16, 'التفسير الميسّر');
  } else if (sourceId === 'saadi') {
    entry = await fetchQuranComTafsir(verseKey, 91, 'تفسير السعدي');
  } else if (sourceId === 'ibn_kathir') {
    entry = await fetchQuranComTafsir(verseKey, 14, 'تفسير ابن كثير');
  } else if (sourceId === 'jalalayn') {
    entry = await fetchAlQuranCloud(verseKey, 'ar.jalalayn', 'تفسير الجلالين');
  } else if (sourceId === 'en_sahih') {
    entry = await fetchAlQuranCloud(verseKey, 'en.sahih', 'Saheeh International (English)');
  }

  if (!entry) throw new Error('تعذّر جلب هذا المصدر حاليًا');
  tafsirCache.set(cacheKey, entry);
  void idbPutTafsir(cacheKey, entry);
  return entry;
}

async function fetchAlQuranCloud(
  verseKey: string,
  edition: string,
  label: string
): Promise<{ source: string; text: string } | null> {
  try {
    const res = await fetch(`https://api.alquran.cloud/v1/ayah/${verseKey}/${edition}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { text?: string } };
    const text = json.data?.text?.trim();
    return text ? { source: label, text } : null;
  } catch {
    return null;
  }
}

async function fetchQuranComTafsir(
  verseKey: string,
  tafsirId: number,
  label: string
): Promise<{ source: string; text: string } | null> {
  try {
    const res = await fetch(`${API_BASE}/tafsirs/${tafsirId}/by_ayah/${verseKey}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { tafsir?: { text?: string } };
    const clean = (json.tafsir?.text ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return clean ? { source: label, text: clean } : null;
  } catch {
    return null;
  }
}

/** جلب آيات نطاق داخل سورة واحدة (لجلسات التسميع والمتابعة) */
export async function fetchVerseRange(
  chapterId: number,
  fromAyah: number,
  toAyah: number
): Promise<ApiVerse[]> {
  const out: ApiVerse[] = [];
  let page = 1;
  for (;;) {
    const url =
      `${API_BASE}/verses/by_chapter/${chapterId}?words=true&per_page=300&page=${page}` +
      `&word_fields=text_uthmani,location,audio_url` +
      `&fields=text_uthmani,chapter_id,verse_key`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      verses: ApiVerse[];
      pagination?: { total_pages?: number };
    };
    for (const v of json.verses || []) {
      if (v.verse_number >= fromAyah && v.verse_number <= toAyah) out.push(v);
    }
    const totalPages = json.pagination?.total_pages ?? 1;
    if (page >= totalPages) break;
    if (out.length > 0 && out[out.length - 1].verse_number >= toAyah) break;
    page++;
  }
  return out.sort((a, b) => a.verse_number - b.verse_number);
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
