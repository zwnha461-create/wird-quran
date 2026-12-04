// ─── ورد القرآن v4 — إدارة الحالة والتخزين المحلي وسجل التسميع ────────────────
// متوافق بالكامل مع بيانات الإصدارات السابقة (wird-quran-v1) بدون فقدان أي سجل.

import { BRAND } from '../config/brand';
import { DEFAULT_RECITER_ID, type BookmarkSlotMeta, type HighlightColor } from './quranMeta';

export const TOTAL_PAGES = 604;
export const STORAGE_KEY = 'wird-quran-v1';

export type ThemeName = 'light' | 'sepia' | 'dark' | 'oled';
export type AccentName = 'cedar' | 'sapphire' | 'amber' | 'plum';
export type ReadingMode = 'phone' | 'ipad';
export type WirdMode = 'random' | 'sequential';
export type MushafFont = 'amiri' | 'scheherazade';
export type LineHeightMode = 'compact' | 'normal' | 'relaxed';
export type BookmarkSlotId = BookmarkSlotMeta['id'];

export interface Wird {
  id: string;
  pages: number[];
  drawnAt: string;
  completedAt: string | null;
}

export interface Favorite {
  id: string;
  page: number;
  verseKey: string;
  surahName: string;
  ayahNumber: number;
  ayahText: string;
  note: string;
  createdAt: string;
}

export interface BookmarkEntry {
  page: number;
  verseKey?: string;
  surahName?: string;
  updatedAt: string;
}

export interface TasmeeSessionRecord {
  id: string;
  surah: number;
  surahName: string;
  fromAyah: number;
  toAyah: number;
  mistakes: number;
  blindMode: boolean;
  createdAt: string;
}

export interface TajweedCourseProgress {
  completedLessons: string[];
  quizScores: Record<string, number>;
  lastLessonId: string | null;
  learnerName: string;
}

export function defaultTajweedCourse(): TajweedCourseProgress {
  return {
    completedLessons: [],
    quizScores: {},
    lastLessonId: null,
    learnerName: '',
  };
}

export interface Settings {
  pagesPerWird: number;
  wirdMode: WirdMode;
  theme: ThemeName;
  accent: AccentName;
  readingMode: ReadingMode | null;
  spreadView: boolean;
  mushafFont: MushafFont;
  lineHeight: LineHeightMode;
  fontScale: number;
  tajweed: boolean;
  reciterId: string;
}

export interface AppState {
  readPages: number[];
  wirds: Wird[];
  favorites: Favorite[];
  bookmarks: Record<BookmarkSlotId, BookmarkEntry | null>;
  highlights: Record<string, HighlightColor>;
  recentPages: number[];
  tasmeeSessions: TasmeeSessionRecord[];
  tajweedCourse: TajweedCourseProgress;
  khatmaCount: number;
  bestStreak: number;
  dailyMinutes: Record<string, number>;
  settings: Settings;
}

export function defaultBookmarks(): Record<BookmarkSlotId, BookmarkEntry | null> {
  return { wird: null, hifz: null, qiyam: null, tadabbur: null };
}

export function defaultSettings(): Settings {
  return {
    pagesPerWird: 4,
    wirdMode: 'random',
    theme: BRAND.defaultTheme,
    accent: BRAND.defaultAccent,
    readingMode: null,
    spreadView: true,
    mushafFont: 'amiri',
    lineHeight: 'normal',
    fontScale: 1,
    tajweed: false,
    reciterId: DEFAULT_RECITER_ID,
  };
}

export function defaultState(): AppState {
  return {
    readPages: [],
    wirds: [],
    favorites: [],
    bookmarks: defaultBookmarks(),
    highlights: {},
    recentPages: [],
    tasmeeSessions: [],
    tajweedCourse: defaultTajweedCourse(),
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

function mapLegacyAccent(raw: unknown): AccentName {
  if (raw === 'cedar' || raw === 'emerald') return 'cedar';
  if (raw === 'sapphire' || raw === 'navy') return 'sapphire';
  if (raw === 'amber' || raw === 'gold') return 'amber';
  if (raw === 'plum' || raw === 'burgundy') return 'plum';
  return BRAND.defaultAccent;
}

export function normalizeState(parsed: Partial<AppState>): AppState {
  const base = defaultState();
  const rawSettings: Partial<Settings> = parsed.settings ?? {};
  const validThemes: ThemeName[] = ['light', 'sepia', 'dark', 'oled'];
  const validFonts: MushafFont[] = ['amiri', 'scheherazade'];
  const validLH: LineHeightMode[] = ['compact', 'normal', 'relaxed'];

  const theme: ThemeName = validThemes.includes(rawSettings.theme as ThemeName)
    ? (rawSettings.theme as ThemeName)
    : base.settings.theme;
  const accent: AccentName = mapLegacyAccent(rawSettings.accent);
  const mushafFont: MushafFont = validFonts.includes(rawSettings.mushafFont as MushafFont)
    ? (rawSettings.mushafFont as MushafFont)
    : base.settings.mushafFont;
  const lineHeight: LineHeightMode = validLH.includes(rawSettings.lineHeight as LineHeightMode)
    ? (rawSettings.lineHeight as LineHeightMode)
    : base.settings.lineHeight;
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
    bookmarks: {
      ...defaultBookmarks(),
      ...(parsed.bookmarks && typeof parsed.bookmarks === 'object' ? parsed.bookmarks : {}),
    },
    highlights: parsed.highlights && typeof parsed.highlights === 'object' ? { ...parsed.highlights } : {},
    recentPages: Array.isArray(parsed.recentPages)
      ? parsed.recentPages.filter((n) => typeof n === 'number' && n >= 1 && n <= TOTAL_PAGES).slice(0, 10)
      : [],
    tasmeeSessions: Array.isArray(parsed.tasmeeSessions) ? parsed.tasmeeSessions.slice(0, 30) : [],
    tajweedCourse:
      parsed.tajweedCourse && typeof parsed.tajweedCourse === 'object'
        ? {
            completedLessons: Array.isArray(parsed.tajweedCourse.completedLessons)
              ? [...new Set(parsed.tajweedCourse.completedLessons.filter((x): x is string => typeof x === 'string'))]
              : [],
            quizScores:
              parsed.tajweedCourse.quizScores && typeof parsed.tajweedCourse.quizScores === 'object'
                ? { ...parsed.tajweedCourse.quizScores }
                : {},
            lastLessonId:
              typeof parsed.tajweedCourse.lastLessonId === 'string' ? parsed.tajweedCourse.lastLessonId : null,
            learnerName:
              typeof parsed.tajweedCourse.learnerName === 'string' ? parsed.tajweedCourse.learnerName.slice(0, 60) : '',
          }
        : defaultTajweedCourse(),
    khatmaCount: typeof parsed.khatmaCount === 'number' && parsed.khatmaCount >= 0 ? parsed.khatmaCount : 0,
    bestStreak: typeof parsed.bestStreak === 'number' && parsed.bestStreak >= 0 ? parsed.bestStreak : 0,
    dailyMinutes:
      parsed.dailyMinutes && typeof parsed.dailyMinutes === 'object' ? { ...parsed.dailyMinutes } : {},
    settings: {
      pagesPerWird,
      wirdMode,
      theme,
      accent,
      readingMode:
        rawSettings.readingMode === 'phone' || rawSettings.readingMode === 'ipad' ? rawSettings.readingMode : null,
      spreadView: typeof rawSettings.spreadView === 'boolean' ? rawSettings.spreadView : true,
      mushafFont,
      lineHeight,
      fontScale,
      tajweed: typeof rawSettings.tajweed === 'boolean' ? rawSettings.tajweed : false,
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
    // مساحة التخزين ممتلئة أو محظورة
  }
}

export function exportBackupJson(state: AppState): string {
  return JSON.stringify(
    {
      app: 'wird-quran',
      version: 4,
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

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function pendingWird(state: AppState): Wird | null {
  return state.wirds.find((w) => w.completedAt === null) ?? null;
}

export function completedDaySet(state: AppState): Set<string> {
  const set = new Set<string>();
  for (const w of state.wirds) {
    if (w.completedAt) set.add(dayKey(new Date(w.completedAt)));
  }
  return set;
}

export function hasReadToday(state: AppState): boolean {
  const today = dayKey(new Date());
  return completedDaySet(state).has(today) || (state.dailyMinutes[today] ?? 0) > 0;
}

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

export function totalReadingMinutes(state: AppState): number {
  return Object.values(state.dailyMinutes).reduce((sum, m) => sum + (Number.isFinite(m) ? m : 0), 0);
}

export function estimatedHasanat(state: AppState): number {
  const totalPagesRead = state.readPages.length + state.khatmaCount * TOTAL_PAGES;
  return totalPagesRead * 5350;
}

export function formatCompactAr(n: number): string {
  if (n >= 1_000_000) return `${toArabicDigits((n / 1_000_000).toFixed(1))} مليون`;
  if (n >= 1_000) return `${toArabicDigits(Math.round(n / 1_000))} ألف`;
  return toArabicDigits(n);
}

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

export function pushRecentPage(prev: number[], page: number): number[] {
  const filtered = prev.filter((p) => p !== page);
  return [page, ...filtered].slice(0, 10);
}

/** ─── مصحف القيام ─── */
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
    // تجاهل
  }
}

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
