import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Mushaf } from '../tilawa/mushaf';

// مسرح المصحف المتحرك من Tilawa — مدمج أصليًا في بنية الموقع
// يعتمد على ملف quran-text.txt الموحّد (1.4 MB فقط) داخل mushaf.ts دون تكرار.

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
  exampleActive: boolean;
  takeActive?: boolean;
}

const TilawaStage = forwardRef<TilawaStageHandle, Props>(({ exampleActive, takeActive }, ref) => {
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
      if (cancelled) {
        m.destroy();
        return;
      }
      mushafRef.current = m;
      if (!statusRef.current || !noteRef.current) return;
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
      mushafRef.current?.destroy();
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
    <div className={takeActive ? 'tilawa-stage take-active' : 'tilawa-stage'} aria-hidden={false}>
      <div className="tilawa-stage-top">
        <span className="tilawa-stage-status" ref={statusRef} role="status" />
        <span className="tilawa-stage-note" ref={noteRef} hidden />
      </div>
      <div className="tilawa-stage-mount" ref={mountRef} />
    </div>
  );
});

export default TilawaStage;
