import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MushafPage from './MushafPage';
import AudioDock from './AudioDock';
import TafsirModal from './TafsirModal';
import AyahCardModal, { type ShareableAyah } from './AyahCardModal';
import {
  fetchPage,
  fetchChapters,
  fetchVersePage,
  searchVerses,
  chapterName,
  type PageData,
  type ChapterInfo,
  type ApiVerse,
  type SearchHit,
} from '../lib/api';
import { player, ayahAudioUrl } from '../lib/audio';
import { JUZ_RANGES, RECITERS, juzForPage } from '../lib/quranMeta';
import {
  TOTAL_PAGES,
  QIYAM_TOTAL_SHEETS,
  qiyamSheetPages,
  qiyamSheetForPage,
  loadQiyamPosition,
  saveQiyamPosition,
  toArabicDigits,
  type ReadingMode,
} from '../lib/store';
import {
  IconBookOpen,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconPlay,
  IconSearch,
  IconStop,
} from './Icons';

interface Props {
  readingMode: ReadingMode;
  reciterId: string;
  onReciter: (id: string) => void;
  initialPage?: number | null;
  onClearInitialPage?: () => void;
  onFavorite: (page: number, verse: ApiVerse) => void;
  isFavorite: (verseKey: string) => boolean;
  onTrackMinute: () => void;
  onNotify: (msg: string) => void;
}

interface AyahItem {
  chapterId: number;
  verseNumber: number;
  key: string;
}

export default function QiyamView({
  readingMode,
  reciterId,
  onReciter,
  initialPage,
  onClearInitialPage,
  onFavorite,
  isFavorite,
  onTrackMinute,
  onNotify,
}: Props) {
  const [savedPos] = useState(() => loadQiyamPosition());
  const [sheet, setSheet] = useState<number>(() =>
    initialPage ? qiyamSheetForPage(initialPage) : savedPos?.sheet ?? 1
  );
  const [showResumeNote, setShowResumeNote] = useState<boolean>(!!savedPos && !initialPage);
  const [pageData, setPageData] = useState<Record<number, PageData>>({});
  const [errors, setErrors] = useState<Record<number, boolean>>({});
  const [chapters, setChapters] = useState<ChapterInfo[]>([]);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [repeat, setRepeat] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [hifz, setHifz] = useState(false);
  // شكل العرض: «qiyam» صفحة واحدة مدموجة كالمصحف المطبوع، «normal» خمس صفحات منفصلة
  const [displayMode, setDisplayMode] = useState<'qiyam' | 'normal'>(() => {
    try {
      return localStorage.getItem('wird-quran-qiyam-display') === 'normal' ? 'normal' : 'qiyam';
    } catch {
      return 'qiyam';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('wird-quran-qiyam-display', displayMode);
    } catch {
      // تجاهل
    }
  }, [displayMode]);
  const [highlightKey, setHighlightKey] = useState<string | null>(savedPos?.verseKey ?? null);
  const [tafsirTarget, setTafsirTarget] = useState<{ verse: ApiVerse; surahName: string } | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareableAyah | null>(null);

  // أدوات القفز والبحث
  const [surahSel, setSurahSel] = useState(1);
  const [ayahInput, setAyahInput] = useState('1');
  const [juzSel, setJuzSel] = useState(1);
  const [pageInput, setPageInput] = useState('');
  const [jumpError, setJumpError] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(true);

  const seqRef = useRef<{ list: AyahItem[]; index: number } | null>(null);
  const pages = useMemo(() => qiyamSheetPages(sheet), [sheet]);

  useEffect(() => {
    if (initialPage) {
      setSheet(qiyamSheetForPage(initialPage));
      setHighlightKey(null);
      setShowResumeNote(false);
      onClearInitialPage?.();
      setTimeout(() => {
        document.getElementById(`qiyam-page-${initialPage}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, 220);
    }
  }, [initialPage, onClearInitialPage]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') onTrackMinute();
    }, 60000);
    return () => window.clearInterval(id);
  }, [onTrackMinute]);

  const load = useCallback(async (p: number) => {
    try {
      const d = await fetchPage(p);
      setPageData((prev) => ({ ...prev, [p]: d }));
      setErrors((prev) => ({ ...prev, [p]: false }));
    } catch {
      setErrors((prev) => ({ ...prev, [p]: true }));
    }
  }, []);

  useEffect(() => {
    for (const p of pages) void load(p);
  }, [pages, load]);

  useEffect(() => {
    fetchChapters()
      .then(setChapters)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    return () => player.stop();
  }, []);

  useEffect(() => {
    saveQiyamPosition({ sheet, verseKey: highlightKey });
  }, [sheet, highlightKey]);

  useEffect(() => {
    if (!highlightKey) return;
    const allLoaded = pages.every((p) => pageData[p]);
    if (!allLoaded) return;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-ayah="${highlightKey}"]`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 120);
    return () => clearTimeout(t);
  }, [highlightKey, pageData, pages]);

  const stopPlayback = useCallback(() => {
    seqRef.current = null;
    player.stop();
    setPlayingKey(null);
  }, []);

  const playRepeated = useCallback(
    (item: AyahItem, timesLeft: number) => {
      const sName = chapterName(chapters, item.chapterId);
      const label = sName
        ? `سورة ${sName} • الآية ${toArabicDigits(item.verseNumber)}`
        : `آية ${toArabicDigits(item.verseNumber)}`;
      player.play(
        ayahAudioUrl(item.chapterId, item.verseNumber, reciterId),
        item.key,
        () => {
          if (timesLeft > 1) {
            playRepeated(item, timesLeft - 1);
          } else if (seqRef.current === null) {
            setPlayingKey(null);
          }
        },
        speed,
        label
      );
      setPlayingKey(item.key);
    },
    [speed, reciterId, chapters]
  );

  const playAyahFromPage = useCallback(
    (verses: AyahItem[], fromIndex: number) => {
      const item = verses[fromIndex];
      if (!item) return;
      seqRef.current = null;
      playRepeated(item, repeat);
    },
    [playRepeated, repeat]
  );

  const playSheet = useCallback(async () => {
    if (playingKey) {
      stopPlayback();
      return;
    }
    const list: AyahItem[] = [];
    for (const p of pages) {
      const d = pageData[p] ?? (await fetchPage(p).catch(() => null));
      if (d) {
        for (const v of d.verses) {
          list.push({ chapterId: v.chapter_id, verseNumber: v.verse_number, key: `ayah:${v.verse_key}` });
        }
      }
    }
    if (list.length === 0) return;
    const playAt = (index: number) => {
      if (index >= list.length) {
        seqRef.current = null;
        setPlayingKey(null);
        return;
      }
      seqRef.current = { list, index };
      const item = list[index];
      const next = list[index + 1];
      if (next) player.preload(ayahAudioUrl(next.chapterId, next.verseNumber, reciterId));
      const sName = chapterName(chapters, item.chapterId);
      const label = sName
        ? `سورة ${sName} • الآية ${toArabicDigits(item.verseNumber)}`
        : `آية ${toArabicDigits(item.verseNumber)}`;
      player.play(
        ayahAudioUrl(item.chapterId, item.verseNumber, reciterId),
        item.key,
        () => {
          const seq = seqRef.current;
          if (seq) playAt(seq.index + 1);
        },
        speed,
        label
      );
      setPlayingKey(item.key);
    };
    playAt(0);
  }, [pages, pageData, playingKey, speed, reciterId, chapters, stopPlayback]);

  const goToVerse = useCallback(async (chapterId: number, verseNumber: number) => {
    setJumpError(null);
    try {
      const page = await fetchVersePage(chapterId, verseNumber);
      setSheet(qiyamSheetForPage(page));
      setHighlightKey(`${chapterId}:${verseNumber}`);
      setShowResumeNote(false);
    } catch {
      setJumpError('تعذّر العثور على هذه الآية — تحقق من رقم السورة والآية.');
    }
  }, []);

  const goToPage = useCallback((page: number) => {
    if (!Number.isFinite(page) || page < 1 || page > TOTAL_PAGES) {
      setJumpError(`رقم الصفحة يجب أن يكون بين ١ و ${toArabicDigits(TOTAL_PAGES)}.`);
      return;
    }
    setJumpError(null);
    setHighlightKey(null);
    setSheet(qiyamSheetForPage(page));
    setShowResumeNote(false);
    setTimeout(() => {
      document.getElementById(`qiyam-page-${page}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 150);
  }, []);

  const runSearch = useCallback(async () => {
    setSearchError(null);
    setSearchHits(null);
    if (searchQ.trim().length < 2) {
      setSearchError('اكتب كلمتين على الأقل من نص الآية.');
      return;
    }
    setSearching(true);
    try {
      const hits = await searchVerses(searchQ);
      setSearchHits(hits);
      if (hits.length === 0) setSearchError('لا نتائج — جرّب كلمات أدق من نص الآية.');
    } catch {
      setSearchError('تعذّر البحث الآن — تحقق من الاتصال وحاول مجددًا.');
    } finally {
      setSearching(false);
    }
  }, [searchQ]);

  const copyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onNotify('تم النسخ بنجاح');
    },
    [onNotify]
  );

  const copyAyah = useCallback(
    (verse: ApiVerse) => {
      const name = chapterName(chapters, verse.chapter_id);
      void copyText(
        `${verse.text_uthmani} ﴿${toArabicDigits(verse.verse_number)}﴾ — سورة ${name}، الآية ${toArabicDigits(
          verse.verse_number
        )}`
      );
    },
    [chapters, copyText]
  );

  const firstPage = pages[0];
  const lastPage = pages[pages.length - 1];

  return (
    <div className={`reader ${readingMode === 'ipad' ? 'mode-wide' : 'mode-narrow'}`}>
      <section className="card qiyam-intro">
        <div className="section-head">
          <div className="title-with-icon">
            <span className="pill-icon">
              <IconBookOpen size={18} />
            </span>
            <div>
              <h3>مصحف القيام — تصفّح حر وحفظ</h3>
              <p className="hint small">
                {toArabicDigits(QIYAM_TOTAL_SHEETS)} ورقة، كل ورقة {toArabicDigits(5)} صفحات متتالية من مصحف المدينة
                مدموجة في صفحة واحدة كالمصحف المطبوع — أو بدّل لعرض الصفحات العادية من شريط الأدوات. بلا تأثير على
                وردك اليومي.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost sm" onClick={() => setToolsOpen((v) => !v)}>
            {toolsOpen ? 'إخفاء البحث والتنقل' : 'إظهار البحث والتنقل'}
          </button>
        </div>

        {showResumeNote && savedPos && (
          <div className="resume-banner">
            <span>
              أكمل من حيث وقفت: الورقة {toArabicDigits(savedPos.sheet)}
              {savedPos.verseKey ? ` عند الآية ${toArabicDigits(savedPos.verseKey.replace(':', ' : '))}` : ''}
            </span>
            <button type="button" className="btn btn-ghost sm" onClick={() => setShowResumeNote(false)}>
              حسنًا
            </button>
          </div>
        )}
      </section>

      {toolsOpen && (
        <section className="card qiyam-tools">
          <div className="qiyam-row">
            <label className="grow">
              السورة
              <select value={surahSel} onChange={(e) => setSurahSel(Number(e.target.value))}>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {toArabicDigits(c.id)}. {c.name_arabic}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ maxWidth: 110 }}>
              الآية
              <input
                type="number"
                min={1}
                value={ayahInput}
                onChange={(e) => setAyahInput(e.target.value)}
                inputMode="numeric"
              />
            </label>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void goToVerse(surahSel, Math.max(1, Number(ayahInput) || 1))}
            >
              انتقال
            </button>
          </div>

          <div className="qiyam-row">
            <label className="grow">
              الجزء
              <select
                value={juzSel}
                onChange={(e) => {
                  const j = Number(e.target.value);
                  setJuzSel(j);
                  const found = JUZ_RANGES.find((r) => r.juz === j);
                  if (found) goToPage(found.startPage);
                }}
              >
                {JUZ_RANGES.map((r) => (
                  <option key={r.juz} value={r.juz}>
                    الجزء {toArabicDigits(r.juz)} — {r.name} (ص {toArabicDigits(r.startPage)})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ maxWidth: 150 }}>
              صفحة (١–٦٠٤)
              <input
                type="number"
                min={1}
                max={TOTAL_PAGES}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                placeholder="مثال: ٢٥٥"
                inputMode="numeric"
              />
            </label>
            <button type="button" className="btn btn-ghost" onClick={() => goToPage(Number(pageInput))}>
              فتح الصفحة
            </button>
          </div>

          {jumpError && <p className="hint danger small">{jumpError}</p>}

          <div className="qiyam-row">
            <label className="grow">
              بحث فوري في آيات القرآن الكريم
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void runSearch();
                }}
                placeholder="اكتب جزءًا من الآية… مثال: إن الله مع الصابرين"
              />
            </label>
            <button type="button" className="btn btn-primary" disabled={searching} onClick={() => void runSearch()}>
              <IconSearch size={16} /> {searching ? 'يبحث…' : 'بحث'}
            </button>
          </div>

          {searchError && <p className="hint danger small">{searchError}</p>}
          {searchHits && searchHits.length > 0 && (
            <ul className="search-results">
              {searchHits.map((h) => (
                <li key={h.verseKey}>
                  <button
                    type="button"
                    className="search-hit"
                    onClick={() => void goToVerse(h.chapterId, h.verseNumber)}
                  >
                    <strong>
                      سورة {chapterName(chapters, h.chapterId)} — الآية {toArabicDigits(h.verseNumber)}
                    </strong>
                    <span>{h.text.slice(0, 100)}…</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="reader-toolbar glass qiyam-bar">
        <div className="tool-group">
          <button type="button" className="tool-btn" disabled={sheet <= 1} onClick={() => setSheet(sheet - 1)}>
            <IconChevronRight size={16} /> السابقة
          </button>
          <span className="qiyam-sheet-label">
            ورقة {toArabicDigits(sheet)}/{toArabicDigits(QIYAM_TOTAL_SHEETS)}
            <small>
              ص {toArabicDigits(firstPage)}–{toArabicDigits(lastPage)}
            </small>
          </span>
          <button
            type="button"
            className="tool-btn"
            disabled={sheet >= QIYAM_TOTAL_SHEETS}
            onClick={() => setSheet(sheet + 1)}
          >
            التالية <IconChevronLeft size={16} />
          </button>
        </div>

        <div className="tool-group">
          <div className="segmented" role="group" aria-label="شكل عرض الورقة">
            <button
              type="button"
              className={displayMode === 'qiyam' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setDisplayMode('qiyam')}
            >
              مدمج — مصحف القيام
            </button>
            <button
              type="button"
              className={displayMode === 'normal' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setDisplayMode('normal')}
            >
              صفحات عادية
            </button>
          </div>
          <select
            className="tool-select"
            value={reciterId}
            onChange={(e) => onReciter(e.target.value)}
            aria-label="القارئ"
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.shortName}
              </option>
            ))}
          </select>
          <select
            className="tool-select"
            value={repeat}
            onChange={(e) => setRepeat(Number(e.target.value))}
            aria-label="تكرار الآية للحفظ"
            title="تكرار الآية للحفظ"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                تكرار ×{toArabicDigits(n)}
              </option>
            ))}
          </select>
          <select
            className="tool-select"
            value={speed}
            onChange={(e) => {
              const v = Number(e.target.value);
              setSpeed(v);
              player.setRate(v);
            }}
            aria-label="سرعة التلاوة"
          >
            {[0.75, 1, 1.25, 1.5].map((n) => (
              <option key={n} value={n}>
                {toArabicDigits(String(n))}×
              </option>
            ))}
          </select>
          <button
            type="button"
            className={hifz ? 'tool-btn active-toggle' : 'tool-btn'}
            onClick={() => setHifz(!hifz)}
          >
            {hifz ? <IconEye size={16} /> : <IconEyeOff size={16} />}
            <span>{hifz ? 'إظهار النص' : 'اختبار حفظ'}</span>
          </button>
          <button type="button" className="tool-btn primary-pill" onClick={() => void playSheet()}>
            {playingKey ? <IconStop size={15} /> : <IconPlay size={15} />}
            <span>{playingKey ? 'إيقاف' : 'تلاوة الورقة'}</span>
          </button>
        </div>
      </div>

      {hifz && (
        <div className="hifz-banner">
          وضع اختبار الحفظ مفعّل — انقر على أي آية لإظهارها أو إخفائها ومراجعة حفظك.
        </div>
      )}

      {displayMode === 'normal' ? (
        pages.map((p, i) => (
          <div key={p}>
          {i > 0 && (
            <div className="page-divider" id={`qiyam-page-${p}`}>
              <span className="divider-line" />
              <span className="divider-label">صفحة {toArabicDigits(p)}</span>
              <span className="divider-line" />
            </div>
          )}
          {i === 0 && <div id={`qiyam-page-${p}`} />}
          <MushafPage
            page={p}
            data={pageData[p] ?? null}
            error={!!errors[p]}
            onRetry={(pp) => void load(pp)}
            chapters={chapters}
            playingKey={playingKey}
            setPlayingKey={setPlayingKey}
            playAyahSequence={playAyahFromPage}
            onFavorite={onFavorite}
            isFavorite={isFavorite}
            onTafsir={(verse, sName) => setTafsirTarget({ verse, surahName: sName })}
            onShareAyah={(verse, sName) =>
              setShareTarget({
                verseKey: verse.verse_key,
                surahName: sName,
                ayahNumber: verse.verse_number,
                text: verse.text_uthmani,
              })
            }
            onCopyAyah={copyAyah}
            highlightKey={highlightKey}
            hifzMode={hifz}
          />
          </div>
        ))
      ) : (
        <article className="page-card mushaf-frame qiyam-merged">
          <div className="page-head">
            <span className="page-meta-pill">ورقة القيام {toArabicDigits(sheet)}</span>
            <span className="page-meta-center">
              الصفحات {toArabicDigits(firstPage)} – {toArabicDigits(lastPage)}
            </span>
            <span className="page-meta-pill">
              {juzForPage(lastPage).juz !== juzForPage(firstPage).juz
                ? `الجزء ${toArabicDigits(juzForPage(firstPage).juz)} – ${toArabicDigits(juzForPage(lastPage).juz)}`
                : `الجزء ${toArabicDigits(juzForPage(firstPage).juz)}`}
            </span>
          </div>
          <div className="mushaf-text" dir="rtl">
            {pages.map((p) => (
              <span key={p}>
                <span id={`qiyam-page-${p}`} className="page-anchor" />
                <MushafPage
                  page={p}
                  data={pageData[p] ?? null}
                  error={!!errors[p]}
                  onRetry={(pp) => void load(pp)}
                  chapters={chapters}
                  playingKey={playingKey}
                  setPlayingKey={setPlayingKey}
                  playAyahSequence={playAyahFromPage}
                  onFavorite={onFavorite}
                  isFavorite={isFavorite}
                  onTafsir={(verse, sName) => setTafsirTarget({ verse, surahName: sName })}
                  onShareAyah={(verse, sName) =>
                    setShareTarget({
                      verseKey: verse.verse_key,
                      surahName: sName,
                      ayahNumber: verse.verse_number,
                      text: verse.text_uthmani,
                    })
                  }
                  onCopyAyah={copyAyah}
                  highlightKey={highlightKey}
                  hifzMode={hifz}
                  bare
                />
              </span>
            ))}
          </div>
          <div className="page-foot">
            <span className="page-foot-num">
              {toArabicDigits(sheet)} / {toArabicDigits(QIYAM_TOTAL_SHEETS)}
            </span>
          </div>
        </article>
      )}

      <div className="reader-nav">
        <button type="button" className="btn btn-ghost" disabled={sheet <= 1} onClick={() => setSheet(sheet - 1)}>
          <IconChevronRight size={17} /> الورقة السابقة
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={sheet >= QIYAM_TOTAL_SHEETS}
          onClick={() => setSheet(sheet + 1)}
        >
          الورقة التالية <IconChevronLeft size={17} />
        </button>
      </div>

      <AudioDock reciterId={reciterId} onStop={stopPlayback} />

      {tafsirTarget && (
        <TafsirModal
          verse={tafsirTarget.verse}
          surahName={tafsirTarget.surahName}
          onClose={() => setTafsirTarget(null)}
          onPlay={() => {
            const v = tafsirTarget.verse;
            playRepeated({ chapterId: v.chapter_id, verseNumber: v.verse_number, key: `ayah:${v.verse_key}` }, 1);
          }}
          onCopy={(txt) => void copyText(txt)}
        />
      )}

      {shareTarget && (
        <AyahCardModal ayah={shareTarget} onClose={() => setShareTarget(null)} onNotify={onNotify} />
      )}
    </div>
  );
}
