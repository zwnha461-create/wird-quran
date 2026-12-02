import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Mushaf } from '../tilawa/mushaf';
import { indexQuran, type QuranVerse } from '../tilawa/quran-words';

// مسرح المصحف المتحرك من Tilawa — نفس وحدات GitHub الأصلية (src/tilawa/*)
// مدمجة هنا كجزء من بنية الموقع نفسه، لا موقعًا داخل موقع:
// صفحات تُقلَّب وتُبحث وتستقر على موضعك، ومتابعة كلمة بكلمة على الصفحة نفسها.

export interface AyahRef {
  surah: number;
  ayah: number;
}

export interface TilawaStageHandle {
  progress: (fraction: number) => void;
  beginSession: (surah: number, ayah: number) => void;
  beginTake: () => void;
  search: (refs: AyahRef[]) => void;
  lockTo: (surah: number, ayah: number) => void;
  follow: (surah: number, ayah: number, word: number) => void;
  mark: (surah: number, ayah: number, word: number, on: boolean) => void;
  endSession: () => void;
  endWithLit: (refs: AyahRef[]) => void;
}

interface Props {
  /** المثال المتحرك يعمل في وضع الإعداد فقط */
  exampleActive: boolean;
}

const TilawaStage = forwardRef<TilawaStageHandle, Props>(({ exampleActive }, ref) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef<HTMLSpanElement | null>(null);
  const noteRef = useRef<HTMLSpanElement | null>(null);
  const mushafRef = useRef<Mushaf | null>(null);
  const exampleRef = useRef<{ start: () => void; stop: () => void } | null>(null);
  const sessionRef = useRef(false);
  const activeRef = useRef(exampleActive);
  activeRef.current = exampleActive;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { createMushaf } = await import('../tilawa/mushaf');
      if (cancelled || !mountRef.current) return;
      const m = await createMushaf(mountRef.current);
      if (cancelled) return;
      mushafRef.current = m;
      // نص المصحف الكامل لعرض الصفحات بخطها الحقيقي
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}tilawa-data/quran.json`);
        if (res.ok) {
          const verses = (await res.json()) as QuranVerse[];
          if (!cancelled) m.setText(indexQuran(verses));
        }
      } catch {
        // الصفحات تظهر ببياناتها المطبوعة حتى بدون النص الكامل
      }
      if (cancelled || !statusRef.current || !noteRef.current) return;
      const { createMushafExample } = await import('../tilawa/example');
      if (cancelled) return;
      exampleRef.current = createMushafExample(m, {
        status: statusRef.current,
        note: noteRef.current,
      });
      if (activeRef.current && !sessionRef.current) exampleRef.current.start();
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      exampleRef.current?.stop();
      exampleRef.current = null;
      mushafRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!exampleRef.current) return;
    if (exampleActive && !sessionRef.current) exampleRef.current.start();
    else exampleRef.current.stop();
  }, [exampleActive]);

  useImperativeHandle(ref, () => ({
    progress: (f) => mushafRef.current?.progress(f),
    beginSession: (surah, ayah) => {
      sessionRef.current = true;
      exampleRef.current?.stop();
      const m = mushafRef.current;
      if (!m) return;
      m.reading(true);
      void m.lock(m.index(surah, ayah));
    },
    beginTake: () => {
      sessionRef.current = true;
      exampleRef.current?.stop();
      mushafRef.current?.reading(true);
    },
    search: (refs) => {
      const m = mushafRef.current;
      if (!m || !refs.length) return;
      m.search(refs.map((r) => m.index(r.surah, r.ayah)));
    },
    lockTo: (surah, ayah) => {
      const m = mushafRef.current;
      if (!m) return;
      void m.lock(m.index(surah, ayah));
    },
    follow: (surah, ayah, word) => mushafRef.current?.follow(surah, ayah, word),
    mark: (surah, ayah, word, on) => mushafRef.current?.mark(surah, ayah, word, on),
    endSession: () => {
      sessionRef.current = false;
      const m = mushafRef.current;
      if (!m) return;
      m.reading(false);
      m.survey();
    },
    endWithLit: (refs) => {
      sessionRef.current = false;
      const m = mushafRef.current;
      if (!m) return;
      m.reading(false);
      m.lit(refs.map((r) => m.index(r.surah, r.ayah)));
    },
  }));

  if (failed) return null;

  return (
    <div className="tilawa-stage" aria-hidden={false}>
      <div className="tilawa-stage-top">
        <span className="tilawa-stage-status" ref={statusRef} role="status" />
        <span className="tilawa-stage-note" ref={noteRef} hidden />
      </div>
      <div className="tilawa-stage-mount" ref={mountRef} />
    </div>
  );
});

export default TilawaStage;
