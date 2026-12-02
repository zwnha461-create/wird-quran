import { useEffect, useRef, useState } from 'react';
import {
  chapterName,
  fetchVerseRange,
  type ApiVerse,
  type ChapterInfo,
  type PageData,
} from '../lib/api';
import { displayIndex, splitDisplayWords } from '../lib/quranWords';
import {
  ERROR_CLASS_LABELS,
  getTilawa,
  loadTilawaModule,
  tilawaErrorMessage,
  type CheckerEvent,
  type Microphone,
  type PreparedMicrophone,
  type TilawaSession,
} from '../lib/tilawa';
import { toArabicDigits } from '../lib/store';
import { IconClose, IconMic, IconStop } from './Icons';

export interface PassageSegment {
  surah: number;
  fromAyah: number;
  toAyah: number;
}

/** تقسيم صفحات محمّلة إلى مقاطع متصلة داخل سورة واحدة (تصلح لجلسة تسميع) */
export function segmentsFromPages(datas: (PageData | null | undefined)[]): PassageSegment[] {
  const segs: PassageSegment[] = [];
  for (const d of datas) {
    if (!d) continue;
    for (const v of d.verses) {
      const last = segs[segs.length - 1];
      if (last && last.surah === v.chapter_id && last.toAyah === v.verse_number - 1) {
        last.toAyah = v.verse_number;
      } else {
        segs.push({ surah: v.chapter_id, fromAyah: v.verse_number, toAyah: v.verse_number });
      }
    }
  }
  return segs;
}

interface Props {
  chapters: ChapterInfo[];
  segments: PassageSegment[];
  onClose: () => void;
}

type Phase = 'setup' | 'loading' | 'reciting' | 'done';

const STAGE_LABELS: Record<string, string> = {
  model: 'تنزيل نموذج التتبّع',
  reference: 'تنزيل مرجع القرآن',
  warmup: 'تجهيز المحرك',
};

export default function RecitationModal({ chapters, segments, onClose }: Props) {
  const first = segments[0];
  const [surah, setSurah] = useState(first?.surah ?? 1);
  const [fromAyah, setFromAyah] = useState(first?.fromAyah ?? 1);
  const [toAyah, setToAyah] = useState(first?.toAyah ?? 7);
  const [verses, setVerses] = useState<ApiVerse[]>([]);
  const [versesLoading, setVersesLoading] = useState(false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [loadInfo, setLoadInfo] = useState<{ stage: string; fraction: number }>({
    stage: 'model',
    fraction: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<{ ayah: number; idx: number } | null>(null);
  const [marks, setMarks] = useState<Map<string, string>>(new Map());
  const [liveMistakes, setLiveMistakes] = useState<CheckerEvent[]>([]);
  const [summary, setSummary] = useState<CheckerEvent[]>([]);
  const [level, setLevel] = useState(0);

  const modRef = useRef<Awaited<ReturnType<typeof loadTilawaModule>> | null>(null);
  const sessionRef = useRef<TilawaSession | null>(null);
  const micRef = useRef<Microphone | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const aliveRef = useRef(true);

  const chapter = chapters.find((c) => c.id === surah);
  const maxAyah = chapter?.verses_count ?? 999;

  // تجهيز وحدة المحرك (الكود فقط) فور فتح النافذة حتى تنجح نقرة البدء على iOS
  useEffect(() => {
    aliveRef.current = true;
    loadTilawaModule()
      .then((m) => {
        modRef.current = m;
      })
      .catch(() => undefined);
    return () => {
      aliveRef.current = false;
      unsubRef.current?.();
      if (micRef.current) void micRef.current.stop().catch(() => undefined);
      sessionRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // جلب نص المقطع المختار للعرض والمعاينة
  useEffect(() => {
    if (phase === 'reciting' || phase === 'loading') return;
    let cancelled = false;
    setVersesLoading(true);
    fetchVerseRange(surah, Math.max(1, fromAyah), Math.max(fromAyah, toAyah))
      .then((vs) => {
        if (!cancelled) setVerses(vs);
      })
      .catch(() => {
        if (!cancelled) setVerses([]);
      })
      .finally(() => {
        if (!cancelled) setVersesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [surah, fromAyah, toAyah, phase]);

  // تمرير تلقائي للكلمة الجارية
  useEffect(() => {
    if (!current || phase !== 'reciting') return;
    const el = textRef.current?.querySelector(`[data-rec="${current.ayah}:${current.idx}"]`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [current, phase]);

  const applySegment = (s: PassageSegment) => {
    setSurah(s.surah);
    setFromAyah(s.fromAyah);
    setToAyah(s.toAyah);
  };

  const start = () => {
    const mod = modRef.current;
    if (!mod) {
      setError('المحرك ما زال يُجهَّز — انتظر لحظة ثم حاول مجددًا.');
      return;
    }
    let prepared: PreparedMicrophone;
    try {
      prepared = mod.prepareMicrophone();
    } catch (e) {
      setError(tilawaErrorMessage(e));
      return;
    }
    void run(prepared);
  };

  const run = async (prepared: PreparedMicrophone) => {
    setError(null);
    setMarks(new Map());
    setLiveMistakes([]);
    setCurrent(null);
    setSummary([]);
    setLoadInfo({ stage: 'model', fraction: 0 });
    setPhase('loading');
    try {
      const tilawa = await getTilawa((p) =>
        setLoadInfo({ stage: p.stage, fraction: p.fraction })
      );
      if (!aliveRef.current) {
        prepared.release();
        return;
      }
      const vs = await fetchVerseRange(surah, fromAyah, toAyah);
      if (!aliveRef.current) {
        prepared.release();
        return;
      }
      setVerses(vs);
      const session = tilawa.startMemorization(
        { surah, fromAyah, toAyah },
        { confirm: { after: 'next-word' } }
      );
      sessionRef.current = session;
      unsubRef.current = session.subscribe((e) => {
        if (e.type === 'position' && e.state === 'locked') {
          const ref = e.expected ?? e.observed[0]?.word;
          if (ref && ref.surah === surah) {
            setCurrent({
              ayah: ref.ayah,
              idx: displayIndex(ref.surah, ref.ayah, ref.word),
            });
          }
        } else if (e.type === 'checker' && e.state === 'confirmed') {
          const loc = e.location;
          const idx = displayIndex(loc.surah, loc.ayah, loc.word);
          setMarks((prev) => {
            const next = new Map(prev);
            next.set(`${loc.ayah}:${idx}`, e.errorClass);
            return next;
          });
          setLiveMistakes((prev) =>
            prev.some((m) => m.id === e.id) ? prev : [...prev, e]
          );
        }
      });
      const mic = await tilawa.listen(session, {
        prepared,
        onLevel: (db) => setLevel(Math.max(0, Math.min(1, (db + 55) / 50))),
      });
      if (!aliveRef.current) {
        await mic.stop().catch(() => undefined);
        return;
      }
      micRef.current = mic;
      setPhase('reciting');
    } catch (e) {
      try {
        prepared.release();
      } catch {
        // تجاهل
      }
      if (aliveRef.current) {
        setError(tilawaErrorMessage(e));
        setPhase('setup');
      }
    }
  };

  const stop = async () => {
    try {
      await micRef.current?.stop();
    } catch {
      // تجاهل
    }
    micRef.current = null;
    const s = sessionRef.current;
    setSummary(s ? s.mistakes() : liveMistakes);
    unsubRef.current?.();
    unsubRef.current = null;
    setPhase('done');
  };

  const wordTextFor = (m: CheckerEvent): string => {
    const v = verses.find((x) => x.verse_number === m.location.ayah);
    if (!v) return '';
    const words = splitDisplayWords(v.text_uthmani, surah, v.verse_number);
    const idx = displayIndex(surah, v.verse_number, m.location.word);
    return words[idx] ?? '';
  };

  const renderText = (interactive: boolean) => (
    <div className="mushaf-text recite-text" dir="rtl" ref={interactive ? textRef : undefined}>
      {verses.map((v) => {
        const words = splitDisplayWords(v.text_uthmani, surah, v.verse_number);
        return (
          <span key={v.verse_key} className="ayah">
            {words.map((w, i) => {
              const mark = marks.get(`${v.verse_number}:${i}`);
              const isCurrent =
                interactive && current?.ayah === v.verse_number && current?.idx === i;
              const passed =
                interactive &&
                current &&
                (v.verse_number < current.ayah ||
                  (v.verse_number === current.ayah && i < current.idx));
              const cls = [
                'rec-word',
                passed ? 'passed' : '',
                isCurrent ? 'current' : '',
                mark ? `rec-err rec-err-${mark}` : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <span key={i} className={cls} data-rec={`${v.verse_number}:${i}`}>
                  {w}{' '}
                </span>
              );
            })}
            <span className="ayah-end-static">﴿{toArabicDigits(v.verse_number)}﴾</span>{' '}
          </span>
        );
      })}
    </div>
  );

  return (
    <div className="modal-backdrop sheet-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card bottom-sheet recite-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="modal-head">
          <div className="modal-title-group">
            <span className="modal-icon">
              <IconMic size={19} />
            </span>
            <div>
              <h3>التسميع والمتابعة</h3>
              <span className="hint small">
                اقرأ بصوتك — أتابعك كلمة كلمة وأكشف أخطاء الحفظ، وكل ذلك على جهازك فقط
              </span>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <IconClose size={18} />
          </button>
        </div>

        {phase === 'setup' && (
          <>
            {segments.length > 0 && (
              <div className="recite-segments">
                <span className="hint small">مقاطع من صفحتك الحالية:</span>
                <div className="segment-chips">
                  {segments.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      className={
                        s.surah === surah && s.fromAyah === fromAyah && s.toAyah === toAyah
                          ? 'plan-chip active'
                          : 'plan-chip'
                      }
                      onClick={() => applySegment(s)}
                    >
                      {chapterName(chapters, s.surah)} {toArabicDigits(s.fromAyah)}–
                      {toArabicDigits(s.toAyah)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="qiyam-row">
              <label className="grow">
                السورة
                <select
                  value={surah}
                  onChange={(e) => {
                    const s = Number(e.target.value);
                    setSurah(s);
                    setFromAyah(1);
                    const c = chapters.find((x) => x.id === s);
                    setToAyah(Math.min(7, c?.verses_count ?? 7));
                  }}
                >
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {toArabicDigits(c.id)}. {c.name_arabic}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ maxWidth: 100 }}>
                من آية
                <input
                  type="number"
                  min={1}
                  max={maxAyah}
                  value={fromAyah}
                  onChange={(e) =>
                    setFromAyah(Math.max(1, Math.min(maxAyah, Number(e.target.value) || 1)))
                  }
                  inputMode="numeric"
                />
              </label>
              <label style={{ maxWidth: 100 }}>
                إلى آية
                <input
                  type="number"
                  min={fromAyah}
                  max={maxAyah}
                  value={toAyah}
                  onChange={(e) =>
                    setToAyah(
                      Math.max(fromAyah, Math.min(maxAyah, Number(e.target.value) || fromAyah))
                    )
                  }
                  inputMode="numeric"
                />
              </label>
            </div>

            <div className="recite-preview">
              {versesLoading && <div className="shimmer-block">جارٍ تحميل نص المقطع…</div>}
              {!versesLoading && verses.length > 0 && renderText(false)}
              {!versesLoading && verses.length === 0 && (
                <p className="hint danger">تعذّر تحميل نص هذا المقطع — تحقق من الاتصال.</p>
              )}
            </div>

            {error && <p className="hint danger">{error}</p>}

            <p className="hint small">
              أول مرة فقط يُنزَّل نموذج التتبّع (نحو ٢٥–٦٨ MB حسب جهازك) ثم يُحفَظ للجلسات
              التالية. صوتك لا يغادر جهازك إطلاقًا.
            </p>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary full"
                disabled={versesLoading || verses.length === 0}
                onClick={start}
              >
                <IconMic size={17} /> ابدأ التسميع
              </button>
            </div>
          </>
        )}

        {phase === 'loading' && (
          <div className="recite-loading">
            <p>
              {STAGE_LABELS[loadInfo.stage] ?? 'تجهيز'}… {toArabicDigits(Math.round(loadInfo.fraction * 100))}٪
            </p>
            <div className="reader-progress-track">
              <div
                className="reader-progress-fill"
                style={{ width: `${Math.round(loadInfo.fraction * 100)}%` }}
              />
            </div>
            <p className="hint small">قد يأخذ التنزيل الأول بعض الوقت حسب سرعة الاتصال.</p>
          </div>
        )}

        {phase === 'reciting' && (
          <>
            <div className="recite-status">
              <span className="rec-live-dot" aria-hidden="true" />
              <span>جارٍ الاستماع… اقرأ الآن</span>
              <span className="rec-level" aria-hidden="true">
                <span style={{ width: `${Math.round(level * 100)}%` }} />
              </span>
              <span className="badge-soft">
                أخطاء مؤكدة: {toArabicDigits(liveMistakes.length)}
              </span>
            </div>

            {renderText(true)}

            <div className="recite-legend">
              <span className="rec-err rec-err-wrong_word">كلمة خاطئة</span>
              <span className="rec-err rec-err-omitted_word">كلمة منسية</span>
              <span className="rec-err rec-err-added_word">كلمة زائدة</span>
              <span className="rec-err rec-err-skipped_passage">مقطع متخطّى</span>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-danger full" onClick={() => void stop()}>
                <IconStop size={16} /> إنهاء الجلسة وعرض النتيجة
              </button>
            </div>
          </>
        )}

        {phase === 'done' && (
          <>
            <div className="test-score-bar">
              <span>
                مقطع: سورة {chapterName(chapters, surah)} {toArabicDigits(fromAyah)}–
                {toArabicDigits(toAyah)}
              </span>
              <strong>الأخطاء المؤكدة: {toArabicDigits(summary.length)}</strong>
            </div>

            {summary.length === 0 ? (
              <p className="recite-clean">ما شاء الله — لا أخطاء مؤكدة رصدها المحرك في هذه الجلسة.</p>
            ) : (
              <ul className="recite-mistakes">
                {summary.map((m) => (
                  <li key={m.id}>
                    <span className={`rec-err rec-err-${m.errorClass}`}>
                      {ERROR_CLASS_LABELS[m.errorClass] ?? m.errorClass}
                    </span>
                    <span>
                      الآية {toArabicDigits(m.location.ayah)} — الكلمة{' '}
                      {toArabicDigits(m.location.word)}
                      {wordTextFor(m) ? ` «${wordTextFor(m)}»` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setMarks(new Map());
                  setLiveMistakes([]);
                  setCurrent(null);
                  setSummary([]);
                  setPhase('setup');
                }}
              >
                جلسة جديدة
              </button>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                إغلاق
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
