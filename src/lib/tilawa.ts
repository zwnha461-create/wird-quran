// ─── محرك Tilawa: تحميل كسول لجلسات التسميع والمتابعة ───────────────────────
// يُستورَد ‎@tilawa/core‎ ديناميكيًا فقط عند دخول وضع التسميع، فلا يثقل بقية الموقع.
// النموذج يُنزَّل مرة واحدة من CDN المشروع ثم يُحفَظ في Cache API للجلسات التالية،
// وكل المعالجة على الجهاز — الصوت لا يغادر متصفح المستخدم أبدًا.

import type {
  CheckerEvent,
  EngineEvent,
  LoadProgress,
  Microphone,
  Tilawa,
  TilawaSession,
  WordRef,
} from '@tilawa/core';
import type { PreparedMicrophone } from '@tilawa/core/web';

export type {
  CheckerEvent,
  EngineEvent,
  LoadProgress,
  Microphone,
  PreparedMicrophone,
  Tilawa,
  TilawaSession,
  WordRef,
};

type WebModule = typeof import('@tilawa/core/web');

let modulePromise: Promise<WebModule> | null = null;
let tilawaPromise: Promise<Tilawa> | null = null;
let progressListener: ((p: LoadProgress) => void) | null = null;

/** تحميل وحدة الويب (الكود فقط — بلا نموذج) حتى يجهز prepareMicrophone لنقرة البدء */
export function loadTilawaModule(): Promise<WebModule> {
  if (!modulePromise) modulePromise = import('@tilawa/core/web');
  return modulePromise;
}

/** إنشاء المحرك (ينزّل النموذج أول مرة مع إشعار بالتقدم، ثم يُخزَّن) */
export function getTilawa(onProgress?: (p: LoadProgress) => void): Promise<Tilawa> {
  if (onProgress) progressListener = onProgress;
  if (!tilawaPromise) {
    tilawaPromise = (async () => {
      const mod = await loadTilawaModule();
      return mod.createTilawa({
        onProgress: (p) => progressListener?.(p),
      });
    })();
    tilawaPromise.catch(() => {
      tilawaPromise = null;
    });
  }
  return tilawaPromise;
}

/** رسالة عربية مفهومة لأخطاء المايكروفون والمحرك */
export function tilawaErrorMessage(err: unknown): string {
  const reason = (err as { reason?: string } | null)?.reason;
  if (reason === 'denied')
    return 'رفضت إذن المايكروفون — فعّله من إعدادات المتصفح لهذا الموقع ثم حاول مجددًا.';
  if (reason === 'insecure-context')
    return 'المايكروفون يحتاج اتصالًا آمنًا (https) — افتح الموقع من رابطه الرسمي.';
  if (reason === 'unavailable')
    return 'لا يوجد مايكروفون متاح على هذا الجهاز أو تعذّر الوصول إليه.';
  if (err instanceof Error && err.message) return `تعذّرت الجلسة: ${err.message}`;
  return 'حدث خطأ غير متوقع أثناء تجهيز جلسة التسميع.';
}

/** تسميات عربية لفئات أخطاء الحفظ التي يدعمها المحرك */
export const ERROR_CLASS_LABELS: Record<string, string> = {
  wrong_word: 'كلمة خاطئة',
  omitted_word: 'كلمة منسية',
  added_word: 'كلمة زائدة',
  skipped_passage: 'مقطع متخطّى',
};
