// ─── ورد القرآن — إدارة الحالة والتخزين المحلي والنسخ الاحتياطي ─────────────────
// متوافق بالكامل مع بيانات الإصدار السابق (wird-quran-v1) بدون فقدان أي سجل.

import { DEFAULT_RECITER_ID } from './quranMeta';

export const TOTAL_PAGES = 604;
export const STORAGE_KEY = 'wird-quran-v1';

export type ThemeName = 'light' | 'sepia' | 'dark' | 'oled';
export type ReadingMode = 'phone' | 'ipad';
export type WirdMode = 'random' | 'sequential';

export interface Wird {
  id: string;
  pages: number[]; // مرتبة تصاعديًا ومتتالية
  drawnAt: string; // ISO
  completedAt: string | null; // ISO عند الإتمام
}

export interface Favorite {
  id: string;
  page: number;
  verseKey: string; // "34:50"
  surahName: string; // اسم السورة بالعربية
  ayahNumber: number;
  ayahText: string;
  note: string; // ملاحظة تدبّر
  createdAt: string;
}

export interface Settings {
  pagesPerWird: number; // عدد صفحات الورد (افتراضي 4)
  wirdMode: WirdMode; // عشوائي غير مكرر أو متسلسل
  theme: ThemeName;
  readingMode: ReadingMode | null; // null = تلقائي حسب عرض الشاشة
  fontScale: number; // 0.8 – 1.6
  reciterId: string;
}

export interface AppState {
  readPages: number[]; // أرقام الصفحات المقروءة
  wirds: Wird[]; // كل الأوراد (المعلّق منها completedAt=null)
  favorites: Favorite[];
  khatmaCount: number; // عدد الختمات المكتملة
  bestStreak: number; // أطول سلسلة أيام متتالية
  dailyMinutes: Record<string, number>; // دقائق القراءة حسب YYYY-MM-DD
  settings: Settings;
}

export function defaultSettings(): Settings {
  return {
    pagesPerWird: 4,
    wirdMode: 'random',
    theme: 'light',
    readingMode: null,
    fontScale: 1,
    reciterId: DEFAULT_RECITER_ID,
  };
}

export function defaultState(): AppState {
  return {
    readPages: [],
    wirds: [],
    favorites: [],
    khatmaCount: 0,
    bestStreak: 0,
    dailyMinutes: {},
    settings: defaultSettings(),
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return normalizeState(parsed);
  } catch {
    return defaultState();
  }
}

export function normalizeState(parsed: Partial<AppState>): AppState {
  const base = defaultState();
  const rawSettings: Partial<Settings> = parsed.settings ?? {};
  const validThemes: ThemeName[] = ['light', 'sepia', 'dark', 'oled'];
  const theme: ThemeName = validThemes.includes(rawSettings.theme as ThemeName)
    ? (rawSettings.theme as ThemeName)
    : base.settings.theme;
  const wirdMode: WirdMode = rawSettings.wirdMode === 'sequential' ? 'sequential' : 'random';
  const pagesPerWird =
    typeof rawSettings.pagesPerWird === 'number' && rawSettings.pagesPerWird >= 1 && rawSettings.pagesPerWird <= 20
      ? Math.round(rawSettings.pagesPerWird)
      : base.settings.pagesPerWird;
  const fontScale =
    typeof rawSettings.fontScale === 'number' && rawSettings.fontScale >= 0.8 && rawSettings.fontScale <= 1.6
      ? +rawSettings.fontScale.toFixed(2)
      : base.settings.fontScale;

  const state: AppState = {
    readPages: Array.isArray(parsed.readPages)
      ? [...new Set(parsed.readPages.filter((n) => typeof n === 'number' && n >= 1 && n <= TOTAL_PAGES))].sort(
          (a, b) => a - b
        )
      : [],
    wirds: Array.isArray(parsed.wirds) ? parsed.wirds : [],
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    khatmaCount: typeof parsed.khatmaCount === 'number' && parsed.khatmaCount >= 0 ? parsed.khatmaCount : 0,
    bestStreak: typeof parsed.bestStreak === 'number' && parsed.bestStreak >= 0 ? parsed.bestStreak : 0,
    dailyMinutes:
      parsed.dailyMinutes && typeof parsed.dailyMinutes === 'object' ? { ...parsed.dailyMinutes } : {},
    settings: {
      pagesPerWird,
      wirdMode,
      theme,
      readingMode:
        rawSettings.readingMode === 'phone' || rawSettings.readingMode === 'ipad' ? rawSettings.readingMode : null,
      fontScale,
      reciterId: typeof rawSettings.reciterId === 'string' ? rawSettings.reciterId : DEFAULT_RECITER_ID,
    },
  };
  const currentStreak = computeStreak(state);
  if (currentStreak > state.bestStreak) state.bestStreak = currentStreak;
  return state;
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // مساحة التخزين ممتلئة أو محظورة — نتجاهل بهدوء
  }
}

export function exportBackupJson(state: AppState): string {
  return JSON.stringify(
    {
      app: 'wird-quran',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state,
      qiyam: loadQiyamPosition(),
    },
    null,
    2
  );
}

export function importBackupJson(raw: string): { state: AppState; qiyam: QiyamPosition | null } {
  const parsed = JSON.parse(raw) as {
    app?: string;
    data?: Partial<AppState>;
    qiyam?: QiyamPosition | null;
  } & Partial<AppState>;

  const candidate = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!Array.isArray(candidate.readPages) && !Array.isArray(candidate.wirds) && !Array.isArray(candidate.favorites)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح.');
  }
  const state = normalizeState(candidate);
  const qiyam =
    parsed.qiyam && typeof parsed.qiyam.sheet === 'number'
      ? { sheet: parsed.qiyam.sheet, verseKey: parsed.qiyam.verseKey ?? null }
      : null;
  return { state, qiyam };
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** مفتاح اليوم المحلي بصيغة YYYY-MM-DD */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** الورد المعلّق الحالي (إن وجد) */
export function pendingWird(state: AppState): Wird | null {
  return state.wirds.find((w) => w.completedAt === null) ?? null;
}

/** أيام إتمام الأوراد (مجموعة مفاتيح أيام) */
export function completedDaySet(state: AppState): Set<string> {
  const set = new Set<string>();
  for (const w of state.wirds) {
    if (w.completedAt) set.add(dayKey(new Date(w.completedAt)));
  }
  return set;
}

/** خريطة الأوراد المكتملة حسب اليوم YYYY-MM-DD */
export function wirdsByDay(state: AppState): Map<string, Wird[]> {
  const map = new Map<string, Wird[]>();
  for (const w of state.wirds) {
    if (!w.completedAt) continue;
    const k = dayKey(new Date(w.completedAt));
    const arr = map.get(k) ?? [];
    arr.push(w);
    map.set(k, arr);
  }
  return map;
}

/** سلسلة الأيام المتتالية المنتهية اليوم أو أمس */
export function computeStreak(state: AppState): number {
  const days = completedDaySet(state);
  if (days.size === 0) return 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!days.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(dayKey(cursor))) return 0;
  }
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** إجمالي دقائق القراءة المسجّلة */
export function totalReadingMinutes(state: AppState): number {
  return Object.values(state.dailyMinutes).reduce((sum, m) => sum + (Number.isFinite(m) ? m : 0), 0);
}

/**
 * سحب صفحات متتالية من الصفحات غير المقروءة فقط.
 * يدعم الوضع العشوائي (الافتراضي) والوضع المتسلسل من أول صفحة غير مقروءة.
 */
export function drawPages(state: AppState, count: number, modeOverride?: WirdMode): number[] {
  const mode = modeOverride ?? state.settings.wirdMode;
  const reserved = new Set<number>();
  const pending = pendingWird(state);
  if (pending) for (const p of pending.pages) reserved.add(p);
  const read = new Set(state.readPages);

  const unread: number[] = [];
  for (let p = 1; p <= TOTAL_PAGES; p++) {
    if (!read.has(p) && !reserved.has(p)) unread.push(p);
  }
  if (unread.length === 0) return [];

  const n = Math.min(count, unread.length);
  const unreadSet = new Set(unread);

  const starts: number[] = [];
  for (const p of unread) {
    let ok = true;
    for (let i = 1; i < n; i++) {
      if (!unreadSet.has(p + i)) {
        ok = false;
        break;
      }
    }
    if (ok) starts.push(p);
  }

  if (starts.length > 0) {
    const start =
      mode === 'sequential' ? starts[0] : starts[Math.floor(Math.random() * starts.length)];
    return Array.from({ length: n }, (_, i) => start + i);
  }
  return unread.slice(0, n);
}

/** ─── مصحف القيام: ١٢١ ورقة، كل ورقة ٥ صفحات مدينة متتالية (الأخيرة ٤) ─── */
export const QIYAM_TOTAL_SHEETS = 121;
export const QIYAM_PAGES_PER_SHEET = 5;
export const QIYAM_STORAGE_KEY = 'wird-quran-qiyam-v1';

export function qiyamSheetPages(sheet: number): number[] {
  const s = Math.min(QIYAM_TOTAL_SHEETS, Math.max(1, sheet));
  const start = (s - 1) * QIYAM_PAGES_PER_SHEET + 1;
  const end = Math.min(TOTAL_PAGES, start + QIYAM_PAGES_PER_SHEET - 1);
  const pages: number[] = [];
  for (let p = start; p <= end; p++) pages.push(p);
  return pages;
}

export function qiyamSheetForPage(page: number): number {
  return Math.floor((Math.min(TOTAL_PAGES, Math.max(1, page)) - 1) / QIYAM_PAGES_PER_SHEET) + 1;
}

export interface QiyamPosition {
  sheet: number;
  verseKey: string | null;
}

export function loadQiyamPosition(): QiyamPosition | null {
  try {
    const raw = localStorage.getItem(QIYAM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QiyamPosition>;
    if (typeof parsed.sheet !== 'number') return null;
    return { sheet: parsed.sheet, verseKey: parsed.verseKey ?? null };
  } catch {
    return null;
  }
}

export function saveQiyamPosition(pos: QiyamPosition): void {
  try {
    localStorage.setItem(QIYAM_STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // نتجاهل بهدوء
  }
}

/** نطاق صفحات الورد كنص: «الصفحات ٤٣٤ – ٤٣٧» */
export function pageRangeLabel(pages: number[]): string {
  if (pages.length === 0) return '';
  const sorted = [...pages].sort((a, b) => a - b);
  if (sorted.length === 1) return `صفحة ${toArabicDigits(sorted[0])}`;
  return `الصفحات ${toArabicDigits(sorted[0])} – ${toArabicDigits(sorted[sorted.length - 1])}`;
}

export function toArabicDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

export function formatDateAr(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatShortDateAr(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('ar', { day: 'numeric', month: 'short', year: 'numeric' });
}
