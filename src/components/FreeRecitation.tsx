import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { chapterName, fetchChapters, type ChapterInfo } from '../lib/api';
import { displayIndex } from '../lib/quranWords';
import {
  TILAWA_EXPLAIN,
  getTilawa,
  prepareMicLocal,
  tilawaErrorMessage,
  type CheckerEvent,
  type EngineEvent,
  type Microphone,
  type TilawaSession,
} from '../lib/tilawa';
import { toArabicDigits } from '../lib/store';
import { IconMic } from './Icons';
import type { TilawaStageHandle } from './TilawaStage';

// التلاوة الحرة — نفس تجربة Tilawa الأصلية: اضغط واقرأ من أي موضع،
// والمصحف المتحرك فوق يبحث عنك ويقلب لصفحتك ويتابعك كلمة كلمة.

type View = 'idle' | 'loading' | 'load-error' | 'mic-pending' | 'mic-error' | 'listening' | 'stopped';

const MIC_HELP: Record<string, [string, string]> = {
  denied: [
    'الميكروفون محجوب.',
    'يحتاج التسميع الميكروفون ليسمعك. اسمح به من إعدادات المتصفح، ثم حاول مرة أخرى. على الآيفون: الإعدادات › Safari › الميكروفون.',
  ],
  unavailable: ['لم نجد ميكروفونًا.', 'أغلق التطبيقات التي قد تستخدمه، ثم حاول مرة أخرى.'],
  'insecure-context': [
    'هذه الصفحة لا تستطيع استخدام الميكروفون.',
    'المتصفحات تسمح بالميكروفون في الصفحات الآمنة (https) فقط.',
  ],
};

interface Props {
  stageRef: RefObject<TilawaStageHandle | null>;
  onActiveChange: (active: boolean) => void;
}

export default function FreeRecitation({ stageRef, onActiveChange }: Props) {
  const [view, setView] = useState<View>('idle');
  const [loadPct, setLoadPct] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [micError, setMicError] = useState<[string, string]>(MIC_HELP.unavailable);
  const [liveTitle, setLiveTitle] = useState('جارٍ الاستماع');
  const [place, setPlace] = useState('');
  const [hint, setHint] = useState('اقرأ بضع كلمات، وسيعرف تلاوة موضعك.');
  const [notes, setNotes] = useState<CheckerEvent[]>([]);
  const [tentativeIds, setTentativeIds] = useState<ReadonlySet<string>>(new Set());
  const [summary, setSummary] = useState('');

  const chaptersRef = useRef<ChapterInfo[]>([]);
  const runRef = useRef(0);
  const startingRef = useRef(false);
  const takeRef = useRef<{ session: TilawaSession; mic: Microphone | null } | null>(null);
  const eventsRef = useRef<EngineEvent[]>([]);
  const progressRef = useRef({ model: 0, reference: 0, warmup: 0 });
  const shownRef = useRef(false);

  useEffect(() => {
    fetchChapters()
      .then((cs) => (chaptersRef.current = cs))
      .catch(() => undefined);
    return () => {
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

  const handleEvent = useCallback(
    (e: EngineEvent) => {
      eventsRef.current.push(e);
      const stage = stageRef.current;
      if (e.type === 'checker') {
        if (!(e.errorClass in TILAWA_EXPLAIN)) return;
        const idx = displayIndex(e.location.surah, e.location.ayah, e.location.word);
        if (e.state === 'suspected') {
          setNotes((prev) => [...prev.filter((n) => n.id !== e.id), e]);
          setTentativeIds((prev) => new Set(prev).add(e.id));
        } else if (e.state === 'confirmed') {
          stage?.mark(e.location.surah, e.location.ayah, idx, true);
          setNotes((prev) => [...prev.filter((n) => n.id !== e.id), e]);
          setTentativeIds((prev) => {
            const n = new Set(prev);
            n.delete(e.id);
            return n;
          });
        } else if (e.state === 'resolved' || e.state === 'uncertain') {
          stage?.mark(e.location.surah, e.location.ayah, idx, false);
          setNotes((prev) => prev.filter((n) => n.id !== e.id));
          setTentativeIds((prev) => {
            const n = new Set(prev);
            n.delete(e.id);
            return n;
          });
        }
        return;
      }
      if (e.type !== 'position') return;
      const top = e.observed[0];
      if (e.state === 'lost') setHint('ضاع الموضع. واصل القراءة وسيجده تلاوة من جديد.');
      else if (e.state === 'acquiring' && !shownRef.current) setHint('جارٍ تحديد موضعك…');
      else if (e.state === 'ambiguous') setHint('أكثر من موضع يطابق. واصل القراءة.');
      const locked = !!top && e.state === 'locked';
      setLiveTitle(locked ? 'يتابعك' : 'جارٍ الاستماع');
      if (!locked) {
        // أثناء البحث: المصحف يقلّب نحو المرشحين كما في الأصل
        stage?.search(e.observed.map((o) => ({ surah: o.word.surah, ayah: o.word.ayah })));
        return;
      }
      shownRef.current = true;
      setHint('');
      setPlace(`${surahName(top.word.surah)} ${top.word.surah}:${top.word.ayah}`);
      // نفس تسلسل الأصل: قفل على الآية (يقلب لصفحتها) ثم متابعة الكلمة
      stage?.lockTo(top.word.surah, top.word.ayah);
      stage?.follow(
        top.word.surah,
        top.word.ayah,
        displayIndex(top.word.surah, top.word.ayah, top.word.word)
      );
    },
    [stageRef, surahName]
  );

  const start = useCallback(async () => {
    if (startingRef.current || takeRef.current) return;
    startingRef.current = true;
    const run = ++runRef.current;
    const prepared = prepareMicLocal();
    try {
      progressRef.current = { model: 0, reference: 0, warmup: 0 };
      setLoadPct(0);
      setLoadError('');
      setView('loading');
      onActiveChange(true);
      const tilawa = await getTilawa((p) => {
        const d = progressRef.current;
        d[p.stage] = p.fraction;
        const overall = d.model * 0.75 + d.reference * 0.2 + d.warmup * 0.05;
        stageRef.current?.progress(overall);
        if (runRef.current === run) setLoadPct(Math.floor(overall * 100));
      });
      if (runRef.current !== run) {
        prepared?.release();
        return;
      }
      setView('mic-pending');
      const session = tilawa.startFreeRecitation({ minConfidence: 0.35 });
      eventsRef.current = [];
      shownRef.current = false;
      setNotes([]);
      setTentativeIds(new Set());
      setLiveTitle('جارٍ الاستماع');
      setPlace('');
      setHint('اقرأ بضع كلمات، وسيعرف تلاوة موضعك.');
      stageRef.current?.beginTake();
      session.subscribe(handleEvent);
      let mic: Microphone;
      try {
        mic = await tilawa.listen(session, {
          ...(prepared ? { prepared } : {}),
          onLevel: () => undefined,
        });
      } catch (err) {
        session.dispose();
        stageRef.current?.endSession();
        const reason = (err as { reason?: string })?.reason;
        setMicError(MIC_HELP[reason && reason in MIC_HELP ? reason : 'unavailable']);
        setView('mic-error');
        onActiveChange(false);
        return;
      }
      if (runRef.current !== run) {
        await mic.stop().catch(() => undefined);
        session.dispose();
        return;
      }
      takeRef.current = { session, mic };
      setView('listening');
    } catch (err) {
      prepared?.release();
      stageRef.current?.endSession();
      if (runRef.current !== run) return;
      if (err instanceof Error && err.name === 'AbortError') {
        setView('idle');
        onActiveChange(false);
        return;
      }
      setLoadError(tilawaErrorMessage(err));
      setView('load-error');
      onActiveChange(false);
    } finally {
      startingRef.current = false;
    }
  }, [handleEvent, onActiveChange, stageRef]);

  const stop = useCallback(async () => {
    const t = takeRef.current;
    if (!t) return;
    try {
      await t.mic?.stop();
    } catch {
      // تجاهل
    }
    takeRef.current = null;
    const mistakes = t.session.mistakes().filter((m) => m.errorClass in TILAWA_EXPLAIN);
    // الآيات المقروءة فعليًا من أحداث المواضع المقفلة
    const recited: { surah: number; ayah: number }[] = [];
    for (const e of eventsRef.current) {
      if (e.type !== 'position' || e.state !== 'locked') continue;
      const w = e.observed[0]?.word;
      if (!w) continue;
      const last = recited[recited.length - 1];
      if (!last || last.surah !== w.surah || last.ayah !== w.ayah)
        recited.push({ surah: w.surah, ayah: w.ayah });
    }
    stageRef.current?.endWithLit(recited);
    t.session.dispose();
    if (!recited.length) {
      setSummary(
        'لم يتعرّف تلاوة على موضعك هذه المرة. جرّب قراءة أطول، أو بصوت أعلى، أو اقترب من الميكروفون.'
      );
    } else {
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
      const n = mistakes.length;
      const notesText =
        n === 0
          ? 'لا شيء يحتاج مراجعة.'
          : n === 1
            ? 'كلمة واحدة تستحق المراجعة.'
            : n === 2
              ? 'كلمتان تستحقان المراجعة.'
              : `${n} ${n <= 10 ? 'كلمات' : 'كلمة'} تستحق المراجعة.`;
      setSummary(`قرأتَ ${runs.join('، ')}. ${notesText}`);
    }
    setView('stopped');
    onActiveChange(false);
  }, [onActiveChange, stageRef, surahName]);

  const cancelLoad = () => {
    runRef.current++;
    startingRef.current = false;
    stageRef.current?.endSession();
    setView('idle');
    onActiveChange(false);
  };

  return (
    <div className="free-rec">
      <div className="free-rec-head">
        <h4>تلاوة حرة — اقرأ من أي موضع</h4>
        <p className="hint small">
          مثل موقع Tilawa الأصلي: لا تختار شيئًا، اقرأ من أي مكان في المصحف وسيعرف موضعك ويقلب
          الصفحات إليك ويتابعك.
        </p>
      </div>

      {view === 'idle' && (
        <>
          <button type="button" className="free-rec-primary" onClick={() => void start()}>
            <IconMic size={20} />
            <span>ابدأ التلاوة</span>
          </button>
          <p className="hint small">تنزيل لمرة واحدة حتى 70 ميغابايت. صوتك يبقى على جهازك.</p>
        </>
      )}

      {view === 'loading' && (
        <>
          <p className="free-rec-status">جارٍ التجهيز… {toArabicDigits(loadPct)}٪</p>
          <button type="button" className="free-rec-ghost" onClick={cancelLoad}>
            إلغاء
          </button>
        </>
      )}

      {view === 'load-error' && (
        <>
          <p className="free-rec-status">تعذّر تجهيز التلاوة. تحقق من اتصالك وحاول مرة أخرى.</p>
          {loadError && <p className="hint small">{loadError}</p>}
          <button type="button" className="free-rec-primary" onClick={() => void start()}>
            حاول مرة أخرى
          </button>
        </>
      )}

      {view === 'mic-pending' && (
        <p className="free-rec-status">اسمح بالوصول إلى الميكروفون من نافذة متصفحك…</p>
      )}

      {view === 'mic-error' && (
        <>
          <p className="free-rec-status">{micError[0]}</p>
          <p className="hint small">{micError[1]}</p>
          <button type="button" className="free-rec-primary" onClick={() => void start()}>
            حاول مرة أخرى
          </button>
        </>
      )}

      {view === 'listening' && (
        <>
          <div className="free-rec-live">
            <span className="free-rec-live-dot" aria-hidden="true" />
            <strong>{liveTitle}</strong>
            {place && <span>{place}</span>}
          </div>
          {hint && <p className="hint small">{hint}</p>}
          <button type="button" className="free-rec-ghost" onClick={() => void stop()}>
            إيقاف
          </button>
        </>
      )}

      {view === 'stopped' && (
        <>
          <p className="free-rec-status">{summary}</p>
          <button type="button" className="free-rec-primary" onClick={() => void start()}>
            اقرأ مرة أخرى
          </button>
        </>
      )}

      {notes.length > 0 && (view === 'listening' || view === 'stopped') && (
        <div className="free-rec-notes">
          <h5>تستحق المراجعة</h5>
          <ol>
            {notes.map((m) => (
              <li key={m.id} className={tentativeIds.has(m.id) ? 'tentative' : undefined}>
                <strong>
                  {tentativeIds.has(m.id) ? 'احتمال: ' : ''}
                  {TILAWA_EXPLAIN[m.errorClass]?.label} · {m.location.surah}:{m.location.ayah}
                </strong>
                <span>{TILAWA_EXPLAIN[m.errorClass]?.text}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
