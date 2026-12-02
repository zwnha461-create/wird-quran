import { useEffect, useRef, useState } from 'react';
import {
  chapterName,
  fetchChapters,
  fetchVerseRange,
  type ApiVerse,
  type ChapterInfo,
} from '../lib/api';
import { ayahAudioUrl, player } from '../lib/audio';
import { displayIndex, splitDisplayWords } from '../lib/quranWords';
import {
  ERROR_CLASS_LABELS,
  getTilawa,
  prepareMicLocal,
  tilawaErrorMessage,
  type CheckerEvent,
  type Microphone,
  type PreparedMicrophone,
  type TilawaSession,
} from '../lib/tilawa';
import {
  formatShortDateAr,
  toArabicDigits,
  uid,
  type TasmeeSessionRecord,
} from '../lib/store';
import {
  IconCheck,
  IconEye,
  IconEyeOff,
  IconMic,
  IconPlay,
  IconSparkles,
  IconStop,
} from './Icons';
import TilawaStage, { type TilawaStageHandle } from './TilawaStage';
import FreeRecitation from './FreeRecitation';

interface Props {
  reciterId: string;
  sessions: TasmeeSessionRecord[];
  onSaveSession: (record: TasmeeSessionRecord) => void;
}

type Phase = 'setup' | 'loading' | 'reciting' | 'done';

const STAGE_LABELS: Record<string, string> = {
  model: 'تنزيل نموذج الذكاء الاصطناعي للتسميع',
  reference: 'تنزيل مرجع المصحف الصوتي',
  warmup: 'تجهيز محرك المتابعة',
};

const TASMEE_PRESETS: { label: string; surah: number; from: number; to: number }[] = [
  { label: 'سورة الفاتحة', surah: 1, from: 1, to: 7 },
  { label: 'آية الكرسي', surah: 2, from: 255, to: 255 },
  { label: 'أواخر البقرة', surah: 2, from: 284, to: 286 },
  { label: 'بداية سورة الملك', surah: 67, from: 1, to: 10 },
  { label: 'سورة الأعلى', surah: 87, from: 1, to: 19 },
  { label: 'سورة الإخلاص', surah: 112, from: 1, to: 4 },
];

export default function TasmeeView({ reciterId, sessions, onSaveSession }: Props) {
  const [chapters, setChapters] = useState<ChapterInfo[]>([]);
  const [surah, setSurah] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(7);
  const [blindMode, setBlindMode] = useState(true);
  const [verses, setVerses] = useState<ApiVerse[]>([]);
  const [versesLoading, setVersesLoading] = useState(false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [loadInfo, setLoadInfo] = useState({ stage: 'model', fraction: 0 });
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<{ ayah: number; idx: number } | null>(null);
  const [marks, setMarks] = useState<Map<string, string>>(new Map());
  const [liveMistakes, setLiveMistakes] = useState<CheckerEvent[]>([]);
  const [suspected, setSuspected] = useState<CheckerEvent[]>([]);
  const [summary, setSummary] = useState<CheckerEvent[]>([]);
  const [level, setLevel] = useState(0);
  const [freeActive, setFreeActive] = useState(false);

  const stageRef = useRef<TilawaStageHandle | null>(null);
  const stageProgressRef = useRef({ model: 0, reference: 0, warmup: 0 });
  const sessionRef = useRef<TilawaSession | null>(null);
  const micRef = useRef<Microphone | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const aliveRef = useRef(true);

  const chapter = chapters.find((c) => c.id === surah);
  const maxAyah = chapter?.verses_count ?? 286;

  useEffect(() => {
    aliveRef.current = true;
    fetchChapters()
      .then(setChapters)
      .catch(() => undefined);
    return () => {
      aliveRef.current = false;
      unsubRef.current?.();
      if (micRef.current) void micRef.current.stop().catch(() => undefined);
      sessionRef.current?.dispose();
      sessionRef.current = null;
      player.stop();
    };
  }, []);

  useEffect(() => {
    if (phase === 'reciting' || phase === 'loading') return;
    const ctrl = new AbortController();
    setVersesLoading(true);
    fetchVerseRange(surah, Math.max(1, fromAyah), Math.max(fromAyah, toAyah), ctrl.signal)
      .then((vs) => {
        if (!ctrl.signal.aborted) setVerses(vs);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setVerses([]);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setVersesLoading(false);
      });
    return () => ctrl.abort();
  }, [surah, fromAyah, toAyah, phase]);

  useEffect(() => {
    if (!current || phase !== 'reciting') return;
    const el = textRef.current?.querySelector(`[data-rec="${current.ayah}:${current.idx}"]`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [current, phase]);

  const start = () => {
    player.stop();
    const prepared = prepareMicLocal();
    if (!prepared) {
      setError('متصفحك لا يدعم الوصول للمايكروفون أو أن الرابط ليس آمنًا (HTTPS).');
      return;
    }
    void run(prepared);
  };

  const run = async (prepared: PreparedMicrophone) => {
    setError(null);
    setMarks(new Map());
    setLiveMistakes([]);
    setSuspected([]);
    setCurrent(null);
    setSummary([]);
    setLoadInfo({ stage: 'model', fraction: 0 });
    setPhase('loading');
    try {
      stageProgressRef.current = { model: 0, reference: 0, warmup: 0 };
      const tilawa = await getTilawa((p) => {
        setLoadInfo({ stage: p.stage, fraction: p.fraction });
        const d = stageProgressRef.current;
        d[p.stage] = p.fraction;
        stageRef.current?.progress(d.model * 0.75 + d.reference * 0.2 + d.warmup * 0.05);
      });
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

      sessionRef.current?.dispose();
      const session = tilawa.startMemorization(
        { surah, fromAyah, toAyah },
        { confirm: { after: 'next-word' }, minConfidence: 0.35 }
      );
      sessionRef.current = session;
      unsubRef.current = session.subscribe((e) => {
        if (e.type === 'position' && e.state === 'locked') {
          const ref = e.expected ?? e.observed[0]?.word;
          if (ref && ref.surah === surah) {
            const idx = displayIndex(ref.surah, ref.ayah, ref.word);
            setCurrent({ ayah: ref.ayah, idx });
            stageRef.current?.lockTo(ref.surah, ref.ayah);
            stageRef.current?.follow(ref.surah, ref.ayah, idx);
          }
        } else if (e.type === 'checker') {
          const loc = e.location;
          const idx = displayIndex(loc.surah, loc.ayah, loc.word);
          if (e.state === 'confirmed') {
            stageRef.current?.mark(loc.surah, loc.ayah, idx, true);
            setMarks((prev) => {
              const next = new Map(prev);
              next.set(`${loc.ayah}:${idx}`, e.errorClass);
              return next;
            });
            setLiveMistakes((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
            setSuspected((prev) => prev.filter((m) => m.id !== e.id));
          } else if (e.state === 'suspected') {
            setSuspected((prev) => (prev.some((m) => m.id === e.id) ? prev : [...prev, e]));
          } else {
            // resolved: صحّح نفسه — uncertain: ثقة ضعيفة — يُسحب التنبيه المحتمل في الحالتين
            setSuspected((prev) => prev.filter((m) => m.id !== e.id));
          }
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
      stageRef.current?.beginSession(surah, fromAyah);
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
    const finalMistakes = s ? s.mistakes() : liveMistakes;
    unsubRef.current?.();
    unsubRef.current = null;
    s?.dispose();
    sessionRef.current = null;

    stageRef.current?.endSession();
    setSummary(finalMistakes);
    setPhase('done');
    onSaveSession({
      id: uid(),
      surah,
      surahName: chapterName(chapters, surah) || `سورة ${toArabicDigits(surah)}`,
      fromAyah,
      toAyah,
      mistakes: finalMistakes.length,
      blindMode,
      createdAt: new Date().toISOString(),
    });
  };

  const wordTextFor = (m: CheckerEvent): string => {
    const v = verses.find((x) => x.verse_number === m.location.ayah);
    if (!v) return '';
    const words = splitDisplayWords(v.text_uthmani, surah, v.verse_number);
    const idx = displayIndex(surah, v.verse_number, m.location.word);
    return words[idx] ?? '';
  };

  const renderMushafStage = (interactive: boolean) => (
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
              const isSusp =
                interactive &&
                !mark &&
                suspected.some(
                  (m) =>
                    m.location.ayah === v.verse_number &&
                    displayIndex(surah, m.location.ayah, m.location.word) === i
                );
              const isHidden = interactive && blindMode && !passed && !isCurrent && !mark && !isSusp;
              const cls = [
                'rec-word',
                passed ? 'passed' : '',
                isCurrent ? 'current' : '',
                isHidden ? 'rec-hidden' : '',
                isSusp ? 'rec-suspected' : '',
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
    <div className="content">
      <section className="card tasmee-hero">
        <div className="section-head">
          <div className="title-with-icon">
            <span className="pill-icon">
              <IconMic size={20} />
            </span>
            <div>
              <h3>استوديو التسميع الصوتي الذكي</h3>
              <p className="hint small">
                اتلُ بصوتك ليتابعك المصحف كلمة بكلمة ويكشف أخطاء الحفظ فورًا — المعالجة تتم بالكامل على جهازك بخصوصية
                تامة.
              </p>
            </div>
          </div>
          <span className="hero-eyebrow">
            <IconSparkles size={14} /> ذكاء اصطناعي محلي
          </span>
        </div>

        <TilawaStage ref={stageRef} exampleActive={phase === 'setup' && !freeActive} />

        {phase === 'setup' && (
          <FreeRecitation stageRef={stageRef} onActiveChange={setFreeActive} />
        )}

        {phase === 'setup' && (
          <>
            <div className="quick-surah-strip" style={{ marginBottom: 14 }}>
              {TASMEE_PRESETS.map((p) => {
                const active = surah === p.surah && fromAyah === p.from && toAyah === p.to;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className={active ? 'quick-chip active' : 'quick-chip'}
                    onClick={() => {
                      setSurah(p.surah);
                      setFromAyah(p.from);
                      setToAyah(p.to);
                    }}
                  >
                    <strong>{p.label}</strong>
                    <span>
                      الآيات {toArabicDigits(p.from)}–{toArabicDigits(p.to)}
                    </span>
                  </button>
                );
              })}
            </div>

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
                    setToAyah(Math.min(10, c?.verses_count ?? 10));
                  }}
                >
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {toArabicDigits(c.id)}. {c.name_arabic}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ maxWidth: 110 }}>
                من آية
                <input
                  type="number"
                  min={1}
                  max={maxAyah}
                  value={fromAyah}
                  onChange={(e) => setFromAyah(Math.max(1, Math.min(maxAyah, Number(e.target.value) || 1)))}
                  inputMode="numeric"
                />
              </label>
              <label style={{ maxWidth: 110 }}>
                إلى آية
                <input
                  type="number"
                  min={fromAyah}
                  max={maxAyah}
                  value={toAyah}
                  onChange={(e) =>
                    setToAyah(Math.max(fromAyah, Math.min(maxAyah, Number(e.target.value) || fromAyah)))
                  }
                  inputMode="numeric"
                />
              </label>
            </div>

            <div className="tasmee-mode-bar">
              <div>
                <strong>وضع التسميع الغيبي</strong>
                <div className="hint small">تبقى الكلمات مخفية وتظهر تلقائيًا كلمة بكلمة أثناء تلاوتك</div>
              </div>
              <button
                type="button"
                className={blindMode ? 'btn btn-primary sm' : 'btn btn-ghost sm'}
                onClick={() => setBlindMode((v) => !v)}
              >
                {blindMode ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                {blindMode ? 'مفعّل (مخفي)' : 'النص ظاهر'}
              </button>
            </div>

            <div className="recite-preview">
              {versesLoading && <div className="shimmer-block">جارٍ تحميل نص المقطع…</div>}
              {!versesLoading && verses.length > 0 && renderMushafStage(false)}
              {!versesLoading && verses.length === 0 && (
                <p className="hint danger">تعذّر تحميل نص المقطع — تحقق من الاتصال.</p>
              )}
            </div>

            {error && <p className="hint danger">{error}</p>}

            <div className="row" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-primary big full"
                disabled={versesLoading || verses.length === 0 || freeActive}
                onClick={start}
              >
                <IconMic size={19} /> {freeActive ? 'أوقف التلاوة الحرة أولًا' : 'ابدأ التسميع الصوتي الآن'}
              </button>
            </div>
            <p className="hint small footnote">
              في المرة الأولى فقط يُنزَّل نموذج التسميع (٢٥–٦٨ MB) ويُحفظ على جهازك للجلسات التالية.
            </p>
          </>
        )}

        {phase === 'loading' && (
          <div className="recite-loading">
            <strong>
              {STAGE_LABELS[loadInfo.stage] ?? 'جاري التجهيز'}… {toArabicDigits(Math.round(loadInfo.fraction * 100))}٪
            </strong>
            <div className="reader-progress-track">
              <div
                className="reader-progress-fill"
                style={{ width: `${Math.round(loadInfo.fraction * 100)}%` }}
              />
            </div>
            <p className="hint small">لحظات ويبدأ الاستماع المباشر لصوتك…</p>
          </div>
        )}

        {phase === 'reciting' && (
          <>
            <div className="recite-status">
              <span className="rec-live-dot" aria-hidden="true" />
              <strong>جارٍ الاستماع… اتلُ الآن</strong>
              <span className="rec-level" aria-hidden="true">
                <span style={{ width: `${Math.round(level * 100)}%` }} />
              </span>
              <span className="badge-soft">أخطاء مؤكدة: {toArabicDigits(liveMistakes.length)}</span>
              <button
                type="button"
                className="btn btn-ghost sm"
                onClick={() => setBlindMode((v) => !v)}
              >
                {blindMode ? <IconEye size={14} /> : <IconEyeOff size={14} />}
                {blindMode ? 'إظهار النص' : 'إخفاء النص'}
              </button>
            </div>

            <div className="page-card mushaf-frame tasmee-stage">{renderMushafStage(true)}</div>

            {suspected.length > 0 && (
              <div className="rec-susp-list" role="status">
                {suspected.map((m) => (
                  <span key={m.id} className="rec-susp-chip">
                    تنبيه محتمل: {ERROR_CLASS_LABELS[m.errorClass] ?? m.errorClass}
                    {wordTextFor(m) ? ` «${wordTextFor(m)}»` : ''} — واصل وسيتأكد
                  </span>
                ))}
              </div>
            )}

            <div className="recite-legend">
              <span className="rec-err rec-err-wrong_word">كلمة خاطئة</span>
              <span className="rec-err rec-err-omitted_word">كلمة منسية</span>
              <span className="rec-err rec-err-added_word">كلمة زائدة</span>
              <span className="rec-err rec-err-skipped_passage">مقطع متخطّى</span>
            </div>

            <button type="button" className="btn btn-danger big full" onClick={() => void stop()}>
              <IconStop size={17} /> إنهاء الجلسة وعرض التقرير
            </button>
          </>
        )}

        {phase === 'done' && (
          <>
            <div className="test-score-bar">
              <span>
                سورة {chapterName(chapters, surah)} ({toArabicDigits(fromAyah)}–{toArabicDigits(toAyah)})
              </span>
              <strong>الأخطاء المؤكدة: {toArabicDigits(summary.length)}</strong>
            </div>

            {summary.length === 0 ? (
              <div className="recite-clean">
                <IconCheck size={20} /> ما شاء الله — تسميع متقن بلا أخطاء مؤكدة في هذه الجلسة!
              </div>
            ) : (
              <ul className="recite-mistakes">
                {summary.map((m) => (
                  <li key={m.id}>
                    <div className="mistake-info">
                      <span className={`rec-err rec-err-${m.errorClass}`}>
                        {ERROR_CLASS_LABELS[m.errorClass] ?? m.errorClass}
                      </span>
                      <span>
                        الآية {toArabicDigits(m.location.ayah)} — الكلمة {toArabicDigits(m.location.word)}
                        {wordTextFor(m) ? ` «${wordTextFor(m)}»` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost sm"
                      onClick={() =>
                        player.play(
                          ayahAudioUrl(surah, m.location.ayah, reciterId),
                          `ayah:${surah}:${m.location.ayah}`,
                          undefined,
                          1,
                          `تصحيح: سورة ${chapterName(chapters, surah)} • الآية ${toArabicDigits(m.location.ayah)}`
                        )
                      }
                    >
                      <IconPlay size={13} /> استماع للآية
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="row" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setMarks(new Map());
                  setLiveMistakes([]);
                  setSuspected([]);
                  setCurrent(null);
                  setSummary([]);
                  setPhase('setup');
                }}
              >
                <IconMic size={16} /> جلسة تسميع جديدة
              </button>
            </div>
          </>
        )}
      </section>

      {sessions.length > 0 && (
        <section className="card">
          <h3>سجل جلسات التسميع الأخيرة</h3>
          <div className="tasmee-history-list">
            {sessions.slice(0, 8).map((s) => (
              <div key={s.id} className="tasmee-history-row">
                <div>
                  <strong>
                    سورة {s.surahName} ({toArabicDigits(s.fromAyah)}–{toArabicDigits(s.toAyah)})
                  </strong>
                  <span className="hint small">
                    {' '}
                    • {formatShortDateAr(s.createdAt)} • {s.blindMode ? 'تسميع غيبي' : 'تسميع بالنظر'}
                  </span>
                </div>
                <span className={s.mistakes === 0 ? 'status-chip done' : 'status-chip pending'}>
                  {s.mistakes === 0 ? 'متقن بلا أخطاء' : `${toArabicDigits(s.mistakes)} أخطاء`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
