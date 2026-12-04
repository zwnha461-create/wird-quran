// ─── المنهج الموحّد لأكاديمية التجويد (٦ مستويات • ٢٨ درسًا متدرجًا) ─────────
import { TAJWEED_LEVELS_1_TO_3 } from './tajweedLevels1to3';
import { TAJWEED_LEVELS_4_TO_6 } from './tajweedLevels4to6';
import type { TajweedLesson, TajweedLevel } from './tajweedTypes';

export * from './tajweedTypes';

export const TAJWEED_LEVELS: TajweedLevel[] = [
  ...TAJWEED_LEVELS_1_TO_3,
  ...TAJWEED_LEVELS_4_TO_6,
];

export const ALL_TAJWEED_LESSONS: TajweedLesson[] = TAJWEED_LEVELS.flatMap((lvl) => lvl.lessons);

export const TOTAL_TAJWEED_LESSONS = ALL_TAJWEED_LESSONS.length;

export function getLessonById(id: string | null | undefined): TajweedLesson | null {
  if (!id) return null;
  return ALL_TAJWEED_LESSONS.find((l) => l.id === id) ?? null;
}

export function getNextLesson(completedIds: string[]): TajweedLesson {
  const done = new Set(completedIds);
  const firstPending = ALL_TAJWEED_LESSONS.find((l) => !done.has(l.id));
  return firstPending ?? ALL_TAJWEED_LESSONS[ALL_TAJWEED_LESSONS.length - 1];
}

export function getAdjacentLessons(id: string): { prev: TajweedLesson | null; next: TajweedLesson | null } {
  const idx = ALL_TAJWEED_LESSONS.findIndex((l) => l.id === id);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? ALL_TAJWEED_LESSONS[idx - 1] : null,
    next: idx < ALL_TAJWEED_LESSONS.length - 1 ? ALL_TAJWEED_LESSONS[idx + 1] : null,
  };
}
