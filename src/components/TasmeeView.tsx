import { useCallback, useEffect, useRef, useState } from 'react';
import {
  chapterName,
  fetchChapters,
  fetchVerseRange,
  type ChapterInfo,
} from '../lib/api';
import { displayIndex, splitDisplayWords } from '../lib/quranWords';
import {
  TILAWA_EXPLAIN,
  getTilawa,
  prepareMicLocal,
  tilawaErrorMessage,
  type CheckerEvent,
  type EngineEvent,
  type Microphone,
  type Tilawa,
  type TilawaSession,
  type WordRef,
} from '../lib/tilawa';
import { toArabicDigits } from '../lib/store';
import { IconMic, IconStop } from './Icons';

// ─── قسم «التسميع» — نسخة طبق الأصل من تجربة موقع Tilawa (tilawa.dev) ─────────
// منقولة بمنطقها ونصوصها العربية من web/frontend/src/main.ts + example.ts + lib/explain.ts:
// تلاوة حرة من أي موضع (المحرك يجدك)، أو مراجعة مقطع محدد، بنفس حالات العرض والملخص.

type View = 'idle' | 'loading' | 'load-error' | 'mic-pending' | 'mic-error' | 'listening' | 'stopped';

const STAGE_WEIGHT = { model: 0.75, reference: 0.2, warmup: 0.05 } as const;

const MIC_HELP: Record<string, [string, string]> = {
  denied: [
    'الميكروفون محجوب.',
    'يحتاج تلاوة الميكروفون ليسمعك. اسمح به من الأيقونة بجانب شريط العنوان (أو من إعدادات الموقع في متصفحك)، ثم حاول مرة أخرى. على الآيفون: الإعدادات › Safari › الميكروفون.',
  ],
  unavailable: [
    'لم نجد ميكروفونًا.',
    'وصّل ميكروفونًا، أو أغلق التطبيقات التي قد تستخدمه، ثم حاول مرة أخرى.',
  ],
  'insecure-context': [
    'هذه الصفحة لا تستطيع استخدام الميكروفون.',
    'المتصفحات تسمح بالميكروفون في الصفحات الآمنة (https) فقط. افتح الموقع من رابطه الرسمي مباشرة.',
  ],
};

// مقاطع المثال المتحرك على شاشة الانتظار — نفس مقاطع التطبيق المرجعي ونفس الكلمة المتخطاة
interface ExamplePassage {
  surah: number;
  from: number;
  ayahs: string[];
  miss?: number;
}
const EXAMPLE_PASSAGES: ExamplePassage[] = [
  {
    surah: 20,
    from: 25,
    ayahs: [
      'قَالَ رَبِّ ٱشْرَحْ لِى صَدْرِى',
      'وَيَسِّرْ لِىٓ أَمْرِى',
      'وَٱحْلُلْ عُقْدَةًۭ مِّن لِّسَانِى',
      'يَفْقَهُوا۟ قَوْلِى',
    ],
    miss: 9,
  },
  { surah: 94, from: 5, ayahs: ['فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا', 'إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا'] },
  { surah: 55, from: 2, ayahs: ['عَلَّمَ ٱلْقُرْءَانَ', 'خَلَقَ ٱلْإِنسَٰنَ', 'عَلَّمَهُ ٱلْبَيَانَ'] },
];

interface ShownAyah {
  surah: number;
  ayah: number;
  words: string[];
  len: 's' | 'm' | 'l';
}

export default function TasmeeView() {
  const [view, setView] = useState<View>('idle');
  const [chapters, setChapters] = useState<ChapterInfo[]>([]);

  // التحميل
  const [loadPct, setLoadPct] = useState(0);
  const [loadDetail, setLoadDetail] = useState(
    'تنزيل لمرة واحدة. في المرة القادمة يبدأ تلاوة فورًا، حتى بدون إنترنت.'
  );
  const [loadErrorDetail, setLoadErrorDetail] = useState('');
  const [micError, setMicError] = useState<[string, string]>(MIC_HELP.unavailable);
  const [statusText, setStatusText] = useState('على جهازك');
  const [tech, setTech] = useState<{ label: string; value: string }[] | null>(null);

  // الاستماع
  const [liveTitle, setLiveTitle] = useState('جارٍ الاستماع');
  const [place, setPlace] = useState('جارٍ الاستماع');
  const [hint, setHint] = useState<{ text: string; visible: boolean }>({
    text: 'اقرأ بضع كلمات، وسيعرف تلاوة موضعك.',
    visible: true,
  });
  const [level, setLevel] = useState(0);
  const [shown, setShown] = useState<ShownAyah | null>(null);
  const [currentIdx, setCurrentIdx] = useState(-1);
  const [adrift, setAdrift] = useState(false);
  const [marksByAyah, setMarksByAyah] = useState<Map<string, Map<number, string>>>(new Map());
  const [notes, setNotes] = useState<CheckerEvent[]>([]);
  const [summaryText, setSummaryText] = useState('');

  // نموذج المقطع
  const [pSurah, setPSurah] = useState(1);
  const [pFrom, setPFrom] = useState(1);
  const [pTo, setPTo] = useState(7);

  // المثال المتحرك
  const [exIdx, setExIdx] = useState(0);
  const [exStep, setExStep] = useState(0);
  const [exPhase, setExPhase] = useState<'survey' | 'search' | 'found' | 'follow' | 'hold'>('survey');
  const [exStatus, setExStatus] = useState('');

  const mountedRef = useRef(true);
  const runRef = useRef(0);
  const startingRef = useRef(false);
  const takeRef = useRef<{ session: TilawaSession; mic: Microphone | null } | null>(null);
  const eventsRef = useRef<EngineEvent[]>([]);
  const marksRef = useRef<Map<string, CheckerEvent>>(new Map());
  const shownKeyRef = useRef<string | null>(null);
  const ayahWordsCache = useRef<Map<string, string[]>>(new Map());
  const chaptersRef = useRef<ChapterInfo[]>([]);
  const progressRef = useRef({ model: 0, reference: 0, warmup: 0, cached: true });

  useEffect(() => {
    chaptersRef.current = chapters;
  }, [chapters]);

  useEffect(() => {
    mountedRef.current = true;
    fetchChapters()
      .then(setChapters)
      .catch(() => undefined);
    return () => {
      mountedRef.current = false;
      runRef.current++;
      const t = takeRef.current;
      if (t) {
        void t.mic?.stop().catch(() => undefined);
        t.session.dispose();
        takeRef.current = null;
      }
    };
  }, []);

  const surahName = useCallback((surah: number): string => {
    const raw = chapterName(chaptersRef.current, surah);
    if (!raw) return `سورة ${surah}`;
    return raw.startsWith('سورة ') ? raw.slice(5) : raw;
  }, []);

  // ─── المثال المتحرك (نفس إيقاع التطبيق المرجعي) ───
  useEffect(() => {
    if (view !== 'idle') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));

    const passage = EXAMPLE_PASSAGES[exIdx];
    const totalWords = passage.ayahs.reduce((n, a) => n + a.split(' ').length, 0);
    const order: number[] = [];
    for (let i = 0; i < totalWords; i++) if (i !== passage.miss) order.push(i);

    if (reduced) {
      setExPhase('follow');
      setExStep(order.length);
      setExStatus(`${surahName(passage.surah)} ${passage.surah}:${passage.from}`);
      return () => timers.forEach(clearTimeout);
    }

    setExPhase('survey');
    setExStep(0);
    setExStatus('٦٠٤ صفحات. ابدأ من أي موضع.');
    at(1900, () => {
      setExPhase('search');
      setExStatus('جارٍ الاستماع…');
    });
    at(1900 + 1800, () => {
      setExPhase('found');
      setExStatus(`وجدناك: ${surahName(passage.surah)} ${passage.surah}:${passage.from}`);
    });
    const followStart = 1900 + 1800 + 1000;
    order.forEach((_, s) => {
      at(followStart + s * 520, () => {
        setExPhase('follow');
        setExStep(s + 1);
      });
    });
    at(followStart + order.length * 520 + 1700, () => {
      setExIdx((i) => (i + 1) % EXAMPLE_PASSAGES.length);
    });
    return () => timers.forEach(clearTimeout);
  }, [view, exIdx, surahName]);

  // ─── إظهار كلمة الموضع الحالي ───
  const showWord = useCallback(
    async (w: WordRef) => {
      const key = `${w.surah}:${w.ayah}`;
      const at = displayIndex(w.surah, w.ayah, w.word);
      if (shownKeyRef.current !== key) {
        let words = ayahWordsCache.current.get(key);
        if (!words) {
          try {
            const vs = await fetchVerseRange(w.surah, w.ayah, w.ayah);
            const v = vs.find((x) => x.verse_number === w.ayah);
            if (!v) return;
            words = splitDisplayWords(v.text_uthmani, w.surah, w.ayah);
            ayahWordsCache.current.set(key, words);
          } catch {
            return;
          }
        }
        if (!mountedRef.current) return;
        shownKeyRef.current = key;
        setShown({
          surah: w.surah,
          ayah: w.ayah,
          words,
          len: words.length > 30 ? 'l' : words.length > 12 ? 'm' : 's',
        });
        setPlace(`${surahName(w.surah)} ${w.surah}:${w.ayah}`);
      }
      setCurrentIdx(at);
    },
    [surahName]
  );

  const applyChecker = useCallback((e: CheckerEvent) => {
    if (!(e.errorClass in TILAWA_EXPLAIN)) return;
    const key = `${e.location.surah}:${e.location.ayah}`;
    const idx = displayIndex(e.location.surah, e.location.ayah, e.location.word);
    if (e.state === 'confirmed') {
      marksRef.current.set(e.id, e);
      setNotes((prev) => [...prev.filter((n) => n.id !== e.id), e]);
      setMarksByAyah((prev) => {
        const next = new Map(prev);
        const inner = new Map(next.get(key) ?? []);
        inner.set(idx, e.errorClass);
        next.set(key, inner);
        return next;
      });
    } else if (e.state === 'resolved' && marksRef.current.delete(e.id)) {
      // صحّح القارئ نفسه: تُسحب الملاحظة كما في الأصل
      setNotes((prev) => prev.filter((n) => n.id !== e.id));
      setMarksByAyah((prev) => {
        const next = new Map(prev);
        const inner = new Map(next.get(key) ?? []);
        inner.delete(idx);
        next.set(key, inner);
        return next;
      });
    }
  }, []);

  const handleEvent = useCallback(
    (e: EngineEvent) => {
      eventsRef.current.push(e);
      if (e.type === 'checker') {
        applyChecker(e);
        return;
      }
      if (e.type !== 'position') return;
      const top = e.observed[0];
      if (e.state === 'lost') {
        setHint({ text: 'ضاع الموضع. واصل القراءة وسيجده تلاوة من جديد.', visible: true });
      } else if (e.state === 'acquiring' && !shownKeyRef.current) {
        setHint({ text: 'جارٍ تحديد موضعك…', visible: true });
      } else if (e.state === 'ambiguous') {
        setHint({ text: 'أكثر من موضع يطابق. واصل القراءة.', visible: true });
      }
      const locked = !!top && e.state === 'locked';
      setLiveTitle(locked ? 'يتابعك' : 'جارٍ الاستماع');
      setAdrift(!locked);
      if (!top || !locked) return;
      setHint((h) => ({ ...h, visible: false }));
      void showWord(top.word);
    },
    [applyChecker, showWord]
  );

  // ─── بدء جلسة (حرة أو مقطع) — نفس تسلسل الأصل ───
  const start = useCallback(
    async (passage?: { surah: number; fromAyah: number; toAyah: number }) => {
      if (startingRef.current || takeRef.current) return;
      startingRef.current = true;
      const run = ++runRef.current;
      // قبل أي انتظار: يحفظ إيماءة النقر لصوت iOS (يأخذه listen لاحقًا)
      const prepared = prepareMicLocal();
      try {
        progressRef.current = { model: 0, reference: 0, warmup: 0, cached: true };
        setLoadPct(0);
        setLoadDetail('تنزيل لمرة واحدة. في المرة القادمة يبدأ تلاوة فورًا، حتى بدون إنترنت.');
        setView('loading');
        const tilawa: Tilawa = await getTilawa((p) => {
          const d = progressRef.current;
          d[p.stage] = p.fraction;
          if (!p.fromCache && p.stage !== 'warmup' && p.fraction < 1) d.cached = false;
          const overall =
            d.model * STAGE_WEIGHT.model +
            d.reference * STAGE_WEIGHT.reference +
            d.warmup * STAGE_WEIGHT.warmup;
          if (!mountedRef.current || runRef.current !== run) return;
          setLoadPct(Math.floor(overall * 100));
          setLoadDetail(
            d.cached
              ? 'جارٍ التحميل من جهازك.'
              : p.stage === 'warmup'
                ? 'اقتربنا.'
                : 'تنزيل لمرة واحدة. في المرة القادمة يبدأ تلاوة فورًا، حتى بدون إنترنت.'
          );
        });
        if (!mountedRef.current || runRef.current !== run) {
          prepared?.release();
          return;
        }
        const backend = tilawa.model.backend;
        const webgpu = backend.includes('webgpu');
        setTech([
          {
            label: 'يعمل على',
            value: webgpu ? 'WebGPU (شريحة الرسوميات)' : 'WebAssembly (WASM، المعالج)',
          },
          {
            label: 'النموذج',
            value: `${tilawa.model.id}@${tilawa.model.version ?? ''} (${tilawa.model.tier ?? ''})`,
          },
          { label: 'المحرك', value: `@tilawa/core ${tilawa.capabilities.sdkVersion ?? ''}` },
          { label: 'المرجع', value: tilawa.capabilities.referenceVersion },
        ]);
        setStatusText(`على جهازك${webgpu ? ' · WebGPU' : ''}`);

        setView('mic-pending');
        const session = passage
          ? tilawa.startMemorization(passage, { confirm: { after: 'next-word' } })
          : tilawa.startFreeRecitation();

        // تصفير عرض الجلسة
        eventsRef.current = [];
        marksRef.current = new Map();
        shownKeyRef.current = null;
        setShown(null);
        setCurrentIdx(-1);
        setMarksByAyah(new Map());
        setNotes([]);
        setLiveTitle('جارٍ الاستماع');
        setAdrift(false);
        setPlace(
          passage
            ? `${surahName(passage.surah)} ${passage.surah}:${passage.fromAyah}–${passage.toAyah}`
            : 'جارٍ الاستماع'
        );
        setHint({
          text: passage ? 'ابدأ المقطع متى شئت.' : 'اقرأ بضع كلمات، وسيعرف تلاوة موضعك.',
          visible: true,
        });

        session.subscribe(handleEvent);
        let mic: Microphone;
        try {
          mic = await tilawa.listen(session, {
            ...(prepared ? { prepared } : {}),
            onLevel: (db) => setLevel(Math.max(0, Math.min(1, (db + 60) / 50))),
          });
        } catch (err) {
          session.dispose();
          const reason = (err as { reason?: string })?.reason;
          setMicError(MIC_HELP[reason && reason in MIC_HELP ? reason : 'unavailable']);
          setView('mic-error');
          return;
        }
        if (!mountedRef.current || runRef.current !== run) {
          await mic.stop().catch(() => undefined);
          return;
        }
        takeRef.current = { session, mic };
        setView('listening');
      } catch (err) {
        prepared?.release();
        if (!mountedRef.current || runRef.current !== run) return;
        if (err instanceof Error && err.name === 'AbortError') {
          setView('idle');
          return;
        }
        setLoadErrorDetail(tilawaErrorMessage(err));
        setView('load-error');
      } finally {
        startingRef.current = false;
      }
    },
    [handleEvent, surahName]
  );

  const ayahsRecited = useCallback((): { surah: number; ayah: number }[] => {
    const out: { surah: number; ayah: number }[] = [];
    for (const e of eventsRef.current) {
      if (e.type !== 'position' || e.state !== 'locked') continue;
      const w = e.observed[0]?.word;
      if (!w) continue;
      const last = out[out.length - 1];
      if (!last || last.surah !== w.surah || last.ayah !== w.ayah)
        out.push({ surah: w.surah, ayah: w.ayah });
    }
    return out;
  }, []);

  const buildSummary = useCallback(
    (recited: { surah: number; ayah: number }[], mistakes: number): string => {
      if (!recited.length)
        return 'لم يتعرّف تلاوة على موضعك هذه المرة. جرّب قراءة أطول، أو بصوت أعلى، أو اقترب من الميكروفون.';
      const runs: string[] = [];
      let i = 0;
      while (i < recited.length) {
        const first = recited[i];
        let last = first;
        while (
          i + 1 < recited.length &&
          recited[i + 1].surah === first.surah &&
          recited[i + 1].ayah === last.ayah + 1
        )
          last = recited[++i];
        i++;
        runs.push(
          `${surahName(first.surah)} ${first.surah}:${first.ayah}${last.ayah !== first.ayah ? `–${last.ayah}` : ''}`
        );
      }
      const notesText =
        mistakes === 0
          ? 'لا شيء يحتاج مراجعة.'
          : mistakes === 1
            ? 'كلمة واحدة تستحق المراجعة.'
            : mistakes === 2
              ? 'كلمتان تستحقان المراجعة.'
              : `${mistakes} ${mistakes <= 10 ? 'كلمات' : 'كلمة'} تستحق المراجعة.`;
      return `قرأتَ ${runs.join('، ')}. ${notesText}`;
    },
    [surahName]
  );

  const stop = useCallback(async () => {
    const t = takeRef.current;
    if (!t) return;
    try {
      await t.mic?.stop(); // ينهي الجلسة: تصل أحداثها الأخيرة عبر الاشتراك
    } catch {
      // تجاهل
    }
    takeRef.current = null;
    const mistakes = t.session.mistakes().filter((m) => m.errorClass in TILAWA_EXPLAIN);
    setSummaryText(buildSummary(ayahsRecited(), mistakes.length));
    t.session.dispose();
    setLevel(0);
    setView('stopped');
  }, [ayahsRecited, buildSummary]);

  const cancelLoad = () => {
    runRef.current++;
    startingRef.current = false;
    setView('idle');
  };

  // ─── المثال: بناء كلمات المقطع الحالي ───
  const exPassage = EXAMPLE_PASSAGES[exIdx];
  const exWords: { text: string; ayah: number }[] = [];
  exPassage.ayahs.forEach((text, a) => {
    for (const w of text.split(' ')) exWords.push({ text: w, ayah: exPassage.from + a });
  });
  const exOrder: number[] = [];
  exWords.forEach((_, i) => {
    if (i !== exPassage.miss) exOrder.push(i);
  });
  const exCurrent =
    exStep >= exOrder.length ? exOrder[exOrder.length - 1] : exOrder[Math.max(0, exStep - 1)];
  const exDone = exStep >= exOrder.length;
  const exMissed = exPassage.miss !== undefined && exCurrent > exPassage.miss && exPhase !== 'survey' && exPhase !== 'search';
  const exStatusText =
    exPhase === 'follow' || exPhase === 'hold'
      ? `${surahName(exPassage.surah)} ${exPassage.surah}:${exWords[exCurrent]?.ayah ?? exPassage.from}`
      : exStatus;

  const shownMarks = shown ? marksByAyah.get(`${shown.surah}:${shown.ayah}`) : undefined;
  const busy = view === 'loading' || view === 'mic-pending' || view === 'listening';
  const pChapter = chapters.find((c) => c.id === pSurah);
  const pMax = pChapter?.verses_count ?? 286;

  const noteWord = (m: CheckerEvent): string => {
    const words = ayahWordsCache.current.get(`${m.location.surah}:${m.location.ayah}`);
    if (!words) return '';
    return words[displayIndex(m.location.surah, m.location.ayah, m.location.word)] ?? '';
  };

  return (
    <div className="tsm">
      <h2 className="tsm-title">اقرأ من أي موضع في القرآن. تلاوة يعرف أين أنت.</h2>

      <section className="tsm-stage" aria-label="جرّب تلاوة">
        <span className="tsm-status">{statusText}</span>

        {view === 'idle' && (
          <div className="tsm-layer">
            <div className="tsm-place-row">
              <span className="tsm-tag">مثال</span>
              <span className="tsm-place">{exStatusText}</span>
              {exMissed && (
                <span className="tsm-chip">
                  كلمة ناقصة{' '}
                  <span lang="ar" dir="rtl">
                    {exWords[exPassage.miss!]?.text}
                  </span>
                </span>
              )}
            </div>
            <p className="tsm-verse" dir="rtl" lang="ar" aria-hidden="true">
              {exWords.map((w, i) => {
                const cls =
                  exPassage.miss === i && exCurrent > i
                    ? 'word mark'
                    : i === exCurrent && !exDone && exPhase !== 'survey' && exPhase !== 'search'
                      ? 'word current'
                      : i < exCurrent || exDone
                        ? 'word said'
                        : 'word';
                const isAyahEnd = i === exWords.length - 1 || exWords[i + 1].ayah !== w.ayah;
                return (
                  <span key={i}>
                    <span className={cls}>{w.text}</span>
                    {isAyahEnd && (
                      <span className={`ayah-number${i < exCurrent || exDone ? ' said' : ''}`}>
                        {'\u06DD'}
                        {toArabicDigits(w.ayah)}
                      </span>
                    )}{' '}
                  </span>
                );
              })}
            </p>
          </div>
        )}

        {(view === 'listening' || view === 'stopped') && (
          <div className="tsm-layer">
            <div className="tsm-place-row">
              <p className="tsm-place">{place}</p>
              <span className="tsm-level" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className={level * 5 > i + 0.15 ? 'on' : ''} />
                ))}
              </span>
            </div>
            {view === 'listening' && (
              <div className="tsm-verse-wrap">
                {shown && (
                  <p className={`tsm-verse ayah${adrift ? ' adrift' : ''}`} data-len={shown.len} dir="rtl" lang="ar">
                    {shown.words.map((w, i) => {
                      const mark = shownMarks?.get(i);
                      const cls = [
                        'word',
                        i < currentIdx ? 'said' : '',
                        i === currentIdx ? 'current' : '',
                        mark ? 'mark' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');
                      return (
                        <span key={i}>
                          <span className={cls} data-mark={mark}>{w}</span>{' '}
                        </span>
                      );
                    })}
                    <span className="ayah-number">
                      {'\u06DD'}
                      {toArabicDigits(shown.ayah)}
                    </span>
                  </p>
                )}
                {hint.visible && <p className="tsm-hint">{hint.text}</p>}
              </div>
            )}
          </div>
        )}

        {(view === 'loading' || view === 'load-error' || view === 'mic-pending' || view === 'mic-error') && (
          <div className="tsm-layer tsm-layer-center">
            <p className="tsm-stage-note">
              {view === 'loading' && 'جارٍ تجهيز المحرك على جهازك…'}
              {view === 'mic-pending' && 'بانتظار إذن الميكروفون…'}
              {view === 'mic-error' && micError[0]}
              {view === 'load-error' && 'تعذّر تجهيز تلاوة.'}
            </p>
          </div>
        )}
      </section>

      {(view === 'listening' || view === 'stopped') && notes.length > 0 && (
        <div className="tsm-notes-wrap">
          <h3 className="tsm-notes-title">تستحق المراجعة</h3>
          <ol className="tsm-notes">
            {notes.map((m) => (
              <li key={m.id} className="tsm-note">
                <span className="tsm-note-head">
                  {TILAWA_EXPLAIN[m.errorClass]?.label} · {m.location.surah}:{m.location.ayah}
                  {noteWord(m) && (
                    <span className="tsm-note-word" lang="ar" dir="rtl">
                      {noteWord(m)}
                    </span>
                  )}
                </span>
                <span className="tsm-note-text">{TILAWA_EXPLAIN[m.errorClass]?.text}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="tsm-dock">
        {view === 'idle' && (
          <div className="tsm-view">
            <button type="button" className="tsm-primary" onClick={() => void start()}>
              <IconMic size={20} />
              <span>ابدأ التلاوة</span>
            </button>
            <p className="tsm-demo-note">
              مجاني ومفتوح المصدر. تنزيل لمرة واحدة حتى 70 ميغابايت. صوتك يبقى على جهازك.
            </p>
          </div>
        )}

        {view === 'loading' && (
          <div className="tsm-view">
            <div className="tsm-state">
              <h3>جارٍ التجهيز…</h3>
              <p className="tsm-copy">{loadDetail}</p>
              <div className="tsm-progress-row">
                <div className="tsm-progress-track" role="progressbar" aria-label="جارٍ التجهيز" aria-valuemin={0} aria-valuemax={100} aria-valuenow={loadPct}>
                  <div style={{ width: `${loadPct}%` }} />
                </div>
                <p>{toArabicDigits(loadPct)}٪</p>
              </div>
            </div>
            <button type="button" className="tsm-secondary" onClick={cancelLoad}>
              إلغاء
            </button>
          </div>
        )}

        {view === 'load-error' && (
          <div className="tsm-view" role="alert">
            <div className="tsm-state">
              <h3>تعذّر تجهيز تلاوة.</h3>
              <p className="tsm-copy">تحقق من اتصالك وحاول مرة أخرى. ما تم تنزيله محفوظ.</p>
              {loadErrorDetail && <p className="tsm-error-detail">{loadErrorDetail}</p>}
            </div>
            <button type="button" className="tsm-primary" onClick={() => void start()}>
              حاول مرة أخرى
            </button>
          </div>
        )}

        {view === 'mic-pending' && (
          <div className="tsm-view" role="status">
            <div className="tsm-state">
              <h3>اسمح بالوصول إلى الميكروفون</h3>
              <p className="tsm-copy">
                اختر «سماح» في نافذة متصفحك. إن لم ترَ نافذة، انظر الأيقونة بجانب شريط العنوان.
              </p>
            </div>
          </div>
        )}

        {view === 'mic-error' && (
          <div className="tsm-view" role="alert">
            <div className="tsm-state">
              <h3>{micError[0]}</h3>
              <p className="tsm-copy">{micError[1]}</p>
            </div>
            <button type="button" className="tsm-primary" onClick={() => void start()}>
              حاول مرة أخرى
            </button>
          </div>
        )}

        {view === 'listening' && (
          <div className="tsm-view tsm-view-live">
            <div className="tsm-live" role="status">
              <span className="tsm-live-mic">
                <IconMic size={22} />
              </span>
              <span className="tsm-live-text">
                <strong>{liveTitle}</strong>
                <span>اقرأ من أي موضع. الصوت يبقى على جهازك.</span>
              </span>
            </div>
            <button type="button" className="tsm-secondary" onClick={() => void stop()}>
              <span className="tsm-stop-icon" aria-hidden="true" />
              <span>إيقاف</span>
            </button>
          </div>
        )}

        {view === 'stopped' && (
          <div className="tsm-view">
            <p className="tsm-summary">{summaryText}</p>
            <button type="button" className="tsm-primary" onClick={() => void start()}>
              اقرأ مرة أخرى
            </button>
          </div>
        )}
      </div>

      <div className="tsm-strip">
        <details className="tsm-disclosure">
          <summary>راجع مقطعًا محددًا</summary>
          <form
            className="tsm-passage-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pSurah || !pFrom || pTo < pFrom) return;
              void start({ surah: pSurah, fromAyah: pFrom, toAyah: pTo });
            }}
          >
            <p>اختر ما ستقرؤه. يلتزم تلاوة بالمقطع وينبّهك لأي كلمة ناقصة أو زائدة أو مختلفة.</p>
            <label>
              السورة
              <select
                value={pSurah}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  setPSurah(s);
                  setPFrom(1);
                  const c = chapters.find((x) => x.id === s);
                  setPTo(Math.min(c?.verses_count ?? 7, 7));
                }}
                required
              >
                {chapters.length === 0 && <option value={1}>جارٍ التحميل…</option>}
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}. {surahName(c.id)}
                  </option>
                ))}
              </select>
            </label>
            <div className="tsm-passage-range">
              <label>
                من الآية
                <input
                  type="number"
                  min={1}
                  max={pMax}
                  value={pFrom}
                  onChange={(e) => setPFrom(Math.max(1, Math.min(pMax, Number(e.target.value) || 1)))}
                  required
                  inputMode="numeric"
                />
              </label>
              <label>
                إلى الآية
                <input
                  type="number"
                  min={pFrom}
                  max={pMax}
                  value={pTo}
                  onChange={(e) =>
                    setPTo(Math.max(pFrom, Math.min(pMax, Number(e.target.value) || pFrom)))
                  }
                  required
                  inputMode="numeric"
                />
              </label>
            </div>
            <button type="submit" className="tsm-secondary" disabled={busy}>
              ابدأ هذا المقطع
            </button>
          </form>
        </details>

        <details className="tsm-disclosure">
          <summary>تفاصيل تقنية</summary>
          {tech ? (
            <dl className="tsm-tech">
              {tech.map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <dl className="tsm-tech">
              <div>
                <dt>يعمل على</dt>
                <dd>لم يُحمَّل بعد. يستخدم تلاوة WebGPU إن توفّر، وإلا WebAssembly.</dd>
              </div>
            </dl>
          )}
        </details>

        <p className="tsm-scope">
          ينبّه تلاوة للكلمات المختلفة والناقصة والزائدة وللمقاطع المتخطّاة. لا يقيّم النطق ولا
          التجويد حاليًا.
        </p>
      </div>
    </div>
  );
}
