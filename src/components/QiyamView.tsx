import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MushafPage from './MushafPage';
import AudioDock from './AudioDock';
import TafsirModal from './TafsirModal';
import AyahCardModal, { type ShareableAyah } from './AyahCardModal';
import HifzTestModal from './HifzTestModal';
import RecitationModal, { segmentsFromPages } from './RecitationModal';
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
import { PLAYBACK_SPEEDS, player, ayahAudioUrl } from '../lib/audio';
import {
  HIZB_LIST,
  JUZ_RANGES,
  QUICK_SURAHS,
  RECITERS,
  juzForPage,
  type HighlightColor,
} from '../lib/quranMeta';
import {
  TOTAL_PAGES,
  QIYAM_TOTAL_SHEETS,
  qiyamSheetPages,
  qiyamSheetForPage,
  loadQiyamPosition,
  saveQiyamPosition,
  toArabicDigits,
  type BookmarkSlotId,
  type ReadingMode,
} from '../lib/store';
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconEye,
  IconEyeOff,
  IconGraduation,
  IconMic,
  IconPlay,
  IconRepeat,
  IconScroll,
  IconSearch,
  IconSettings,
  IconStop,
} from './Icons';

interface Props {
  readingMode: ReadingMode;
  tajweed: boolean;
  reciterId: string;
  highlights: Record<string, HighlightColor>;
  recentPages: number[];
  onReciter: (id: string) => void;
  onToggleTajweed: () => void;
  initialPage?: number | null;
  initialVerseKey?: string | null;
  onClearInitial?: () => void;
  onFavorite: (page: number, verse: ApiVerse) => void;
  isFavorite: (verseKey: string) => boolean;
  onHighlight: (verseKey: string, color: HighlightColor | null) => void;
  onSetBookmark: (slot: BookmarkSlotId, page: number, verseKey: string, surahName: string) => void;
  onVisitPage: (page: number) => void;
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
  tajweed,
  reciterId,
  highlights,
  recentPages,
  onReciter,
  onToggleTajweed,
  initialPage,
  initialVerseKey,
  onClearInitial,
  onFavorite,
  isFavorite,
  onHighlight,
  onSetBookmark,
  onVisitPage,
  onTrackMinute,
  onNotify,
}: Props) {
  const [savedPos] = useState(() => loadQiyamPosition());
  const [sheet, setSheet] = useState<number>(() =>
    initialPage ? qiyamSheetForPage(initialPage) : savedPos?.sheet ?? 1
  );
  const [pageData, setPageData] = useState<Record<number, PageData>>({});
  const [errors, setErrors] = useState<Record<number, boolean>>({});
  const [chapters, setChapters] = useState<ChapterInfo[]>([]);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [repeat, setRepeat] = useState(1);
  const [pauseSec, setPauseSec] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [hifz, setHifz] = useState(false);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<0 | 1 | 2 | 3>(0);
  const [highlightKey, setHighlightKey] = useState<string | null>(
    initialVerseKey ?? savedPos?.verseKey ?? null
  );
  const [tafsirTarget, setTafsirTarget] = useState<{ verse: ApiVerse; surahName: string } | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareableAyah | null>(null);
  const [showHifzTest, setShowHifzTest] = useState(false);
  const [showRecite, setShowRecite] = useState(false);

  // نوافذ هادئة منظّمة بدل تكديس النماذج فوق المصحف
  const [indexSheetOpen, setIndexSheetOpen] = useState(false);
  const [toolsSheetOpen, setToolsSheetOpen] = useState(false);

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

  const [rangeFrom, setRangeFrom] = useState(1);
  const [rangeTo, setRangeTo] = useState(5);
  const [rangeLoopCount, setRangeLoopCount] = useState(3);

  const [surahSel, setSurahSel] = useState(1);
  const [ayahInput, setAyahInput] = useState('1');
  const [juzSel, setJuzSel] = useState(1);
  const [hizbSel, setHizbSel] = useState(1);
  const [pageInput, setPageInput] = useState('');
  const [jumpError, setJumpError] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const seqRef = useRef<{ list: AyahItem[]; index: number; loopsLeft: number } | null>(null);
  const pages = useMemo(() => qiyamSheetPages(sheet), [sheet]);

  useEffect(() => {
    if (initialPage) {
      setSheet(qiyamSheetForPage(initialPage));
      setHighlightKey(initialVerseKey ?? null);
      onClearInitial?.();
      setTimeout(() => {
        document.getElementById(`qiyam-page-${initialPage}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, 220);
    }
  }, [initialPage, initialVerseKey, onClearInitial]);

  useEffect(() => {
    if (pages[0]) onVisitPage(pages[0]);
  }, [pages, onVisitPage]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') onTrackMinute();
    }, 60000);
    return () => window.clearInterval(id);
  }, [onTrackMinute]);

  useEffect(() => {
    if (autoScrollSpeed === 0) return;
    const pxPerTick = autoScrollSpeed === 1 ? 0.6 : autoScrollSpeed === 2 ? 1.2 : 2.1;
    let raf = 0;
    const tick = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        setAutoScrollSpeed(0);
        return;
      }
      window.scrollBy(0, pxPerTick);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [autoScrollSpeed]);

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
          if (timesLeft > 1) playRepeated(item, timesLeft - 1);
          else if (seqRef.current === null) setPlayingKey(null);
        },
        speed,
        label,
        pauseSec
      );
      setPlayingKey(item.key);
    },
    [speed, reciterId, chapters, pauseSec]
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

  const runSequence = useCallback(
    (list: AyahItem[], loops = 1) => {
      if (list.length === 0) return;
      const playAt = (index: number, loopsLeft: number) => {
        if (index >= list.length) {
          if (loopsLeft > 1) {
            playAt(0, loopsLeft - 1);
            return;
          }
          seqRef.current = null;
          setPlayingKey(null);
          return;
        }
        seqRef.current = { list, index, loopsLeft };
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
            if (seq) playAt(seq.index + 1, seq.loopsLeft);
          },
          speed,
          label,
          pauseSec
        );
        setPlayingKey(item.key);
      };
      playAt(0, loops);
    },
    [reciterId, chapters, speed, pauseSec]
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
    runSequence(list, 1);
  }, [pages, pageData, playingKey, runSequence, stopPlayback]);

  const playRange = () => {
    const allVerses: ApiVerse[] = [];
    for (const p of pages) {
      const d = pageData[p];
      if (d) allVerses.push(...d.verses);
    }
    if (allVerses.length === 0) return;
    const startIdx = Math.max(0, Math.min(allVerses.length - 1, rangeFrom - 1));
    const endIdx = Math.max(startIdx, Math.min(allVerses.length - 1, rangeTo - 1));
    const slice = allVerses.slice(startIdx, endIdx + 1).map((v) => ({
      chapterId: v.chapter_id,
      verseNumber: v.verse_number,
      key: `ayah:${v.verse_key}`,
    }));
    runSequence(slice, rangeLoopCount);
    setToolsSheetOpen(false);
    onNotify(`بدء تكرار المقطع (${toArabicDigits(slice.length)} آيات × ${toArabicDigits(rangeLoopCount)})`);
  };

  const goToVerse = useCallback(async (chapterId: number, verseNumber: number) => {
    setJumpError(null);
    try {
      const page = await fetchVersePage(chapterId, verseNumber);
      setSheet(qiyamSheetForPage(page));
      setHighlightKey(`${chapterId}:${verseNumber}`);
      setIndexSheetOpen(false);
    } catch {
      setJumpError('تعذّر العثور على هذه الآية — تحقق من الرقم.');
    }
  }, []);

  const goToPage = useCallback((page: number, verseKey?: string | null) => {
    if (!Number.isFinite(page) || page < 1 || page > TOTAL_PAGES) {
      setJumpError(`رقم الصفحة يجب أن يكون بين ١ و ${toArabicDigits(TOTAL_PAGES)}.`);
      return;
    }
    setJumpError(null);
    setHighlightKey(verseKey ?? null);
    setSheet(qiyamSheetForPage(page));
    setIndexSheetOpen(false);
    setTimeout(() => {
      document.getElementById(`qiyam-page-${page}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 160);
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
      if (hits.length === 0) setSearchError('لا نتائج — جرّب كلمات أدق.');
    } catch {
      setSearchError('تعذّر البحث الآن — تحقق من الاتصال.');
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
  const firstJuz = juzForPage(firstPage);

  return (
    <div className={`reader ${readingMode === 'ipad' ? 'mode-wide' : 'mode-narrow'}`}>
      {/* شريط واحد هادئ ونظيف — يفتح المستخدم مباشرة على المصحف */}
      <div className="slim-bar glass">
        <div className="slim-actions">
          <button
            type="button"
            className="slim-btn"
            disabled={sheet <= 1}
            onClick={() => setSheet(sheet - 1)}
            aria-label="الورقة السابقة"
          >
            <IconChevronRight size={17} />
          </button>
          <button
            type="button"
            className="slim-center-btn"
            onClick={() => setIndexSheetOpen(true)}
            title="فتح الفهرس والبحث"
          >
            <strong>
              ورقة {toArabicDigits(sheet)} • ص {toArabicDigits(firstPage)}–{toArabicDigits(lastPage)}
            </strong>
            <span>الجزء {toArabicDigits(firstJuz.juz)} • اضغط للفهرس</span>
          </button>
          <button
            type="button"
            className="slim-btn"
            disabled={sheet >= QIYAM_TOTAL_SHEETS}
            onClick={() => setSheet(sheet + 1)}
            aria-label="الورقة التالية"
          >
            <IconChevronLeft size={17} />
          </button>
        </div>

        <div className="slim-actions">
          <button
            type="button"
            className="slim-btn"
            onClick={() => setIndexSheetOpen(true)}
            aria-label="فهرس وبحث"
          >
            <IconSearch size={16} />
            <span className="hide-xs">فهرس</span>
          </button>
          <button
            type="button"
            className={playingKey ? 'slim-btn accent' : 'slim-btn'}
            onClick={() => void playSheet()}
            aria-label={playingKey ? 'إيقاف التلاوة' : 'تلاوة الورقة'}
          >
            {playingKey ? <IconStop size={15} /> : <IconPlay size={15} />}
            <span className="hide-xs">{playingKey ? 'إيقاف' : 'تلاوة'}</span>
          </button>
          <button
            type="button"
            className="slim-btn"
            onClick={() => setToolsSheetOpen(true)}
            aria-label="أدوات الحفظ والعرض"
          >
            <IconSettings size={16} />
            <span className="hide-xs">أدوات</span>
          </button>
        </div>
      </div>

      {hifz && (
        <div className="hifz-banner">
          وضع إخفاء النص مفعّل — انقر على أي آية لإظهارها أو إخفائها.
        </div>
      )}

      {/* المصحف مباشرة في صدارة الشاشة */}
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
              highlights={highlights}
              onHighlight={onHighlight}
              onSetBookmark={onSetBookmark}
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
              tajweedMode={tajweed}
            />
          </div>
        ))
      ) : (
        <article className="page-card mushaf-frame qiyam-sheet-combined">
          <div className="page-head">
            <span className="page-meta-pill">مصحف القيام — ورقة {toArabicDigits(sheet)}</span>
            <span className="page-meta-center">
              ص {toArabicDigits(firstPage)}–{toArabicDigits(lastPage)}
            </span>
            <span className="page-meta-pill">الجزء {toArabicDigits(firstJuz.juz)}</span>
          </div>
          {pages.map((p, i) => (
            <div key={p} id={`qiyam-page-${p}`}>
              {i > 0 && <span className="page-inline-sep">ص {toArabicDigits(p)}</span>}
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
                highlights={highlights}
                onHighlight={onHighlight}
                onSetBookmark={onSetBookmark}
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
                tajweedMode={tajweed}
                bare
              />
            </div>
          ))}
          <div className="page-foot">
            <span className="page-foot-num">
              ورقة {toArabicDigits(sheet)} من {toArabicDigits(QIYAM_TOTAL_SHEETS)}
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

      {/* شريحة الفهرس والبحث المنظّمة */}
      {indexSheetOpen && (
        <div
          className="modal-backdrop sheet-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setIndexSheetOpen(false)}
        >
          <div className="modal-card bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="modal-head">
              <h3>الفهرس والبحث في المصحف</h3>
              <button type="button" className="icon-btn" onClick={() => setIndexSheetOpen(false)} aria-label="إغلاق">
                <IconClose size={18} />
              </button>
            </div>

            <div className="qiyam-row">
              <label className="grow">
                بحث في آيات القرآن
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void runSearch();
                  }}
                  placeholder="مثال: إن الله مع الصابرين"
                />
              </label>
              <button type="button" className="btn btn-primary" disabled={searching} onClick={() => void runSearch()}>
                <IconSearch size={16} /> {searching ? 'يبحث…' : 'بحث'}
              </button>
            </div>
            {searchError && <p className="hint danger small">{searchError}</p>}
            {searchHits && searchHits.length > 0 && (
              <ul className="search-results" style={{ marginBottom: 14 }}>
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
                      <span>{h.text.slice(0, 95)}…</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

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
              <label style={{ maxWidth: 96 }}>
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
                الجزء (٣٠)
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
                      الجزء {toArabicDigits(r.juz)} — {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grow">
                الحزب (٦٠)
                <select
                  value={hizbSel}
                  onChange={(e) => {
                    const h = Number(e.target.value);
                    setHizbSel(h);
                    const found = HIZB_LIST.find((x) => x.hizb === h);
                    if (found) goToPage(found.startPage);
                  }}
                >
                  {HIZB_LIST.map((h) => (
                    <option key={h.hizb} value={h.hizb}>
                      الحزب {toArabicDigits(h.hizb)} (ص {toArabicDigits(h.startPage)})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="qiyam-row">
              <label className="grow">
                انتقال لصفحة (١–٦٠٤)
                <input
                  type="number"
                  min={1}
                  max={TOTAL_PAGES}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  placeholder="أدخل رقم الصفحة…"
                  inputMode="numeric"
                />
              </label>
              <button type="button" className="btn btn-ghost" onClick={() => goToPage(Number(pageInput))}>
                فتح
              </button>
            </div>
            {jumpError && <p className="hint danger small">{jumpError}</p>}

            <div className="sheet-section-label">السور المأثورة</div>
            <div className="quick-surah-strip">
              {QUICK_SURAHS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="quick-chip"
                  onClick={() => goToPage(item.page, item.verseKey ?? null)}
                >
                  <strong>{item.label}</strong>
                  <span>{item.subtitle}</span>
                </button>
              ))}
            </div>

            {recentPages.length > 0 && (
              <div className="recent-pages-bar">
                <span className="hint small">آخر الصفحات:</span>
                {recentPages.slice(0, 8).map((rp) => (
                  <button key={rp} type="button" className="recent-pill" onClick={() => goToPage(rp)}>
                    ص {toArabicDigits(rp)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* شريحة أدوات التلاوة والحفظ والعرض */}
      {toolsSheetOpen && (
        <div
          className="modal-backdrop sheet-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setToolsSheetOpen(false)}
        >
          <div className="modal-card bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="modal-head">
              <h3>أدوات التلاوة والحفظ</h3>
              <button type="button" className="icon-btn" onClick={() => setToolsSheetOpen(false)} aria-label="إغلاق">
                <IconClose size={18} />
              </button>
            </div>

            <div className="setting-row">
              <strong>شكل العرض</strong>
              <div className="segmented">
                <button
                  type="button"
                  className={displayMode === 'qiyam' ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => setDisplayMode('qiyam')}
                >
                  مصحف القيام
                </button>
                <button
                  type="button"
                  className={displayMode === 'normal' ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => setDisplayMode('normal')}
                >
                  صفحات عادية
                </button>
              </div>
            </div>

            <div className="setting-row">
              <strong>القارئ</strong>
              <select className="tool-select" value={reciterId} onChange={(e) => onReciter(e.target.value)}>
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="qiyam-row" style={{ marginTop: 12 }}>
              <label className="grow">
                تكرار الآية
                <select value={repeat} onChange={(e) => setRepeat(Number(e.target.value))}>
                  {[1, 2, 3, 5, 7, 10].map((n) => (
                    <option key={n} value={n}>
                      ×{toArabicDigits(n)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grow">
                صمت للترديد
                <select value={pauseSec} onChange={(e) => setPauseSec(Number(e.target.value))}>
                  <option value={0}>بلا صمت</option>
                  <option value={2}>٢ ثانية</option>
                  <option value={4}>٤ ثوانٍ</option>
                  <option value={6}>٦ ثوانٍ</option>
                </select>
              </label>
              <label className="grow">
                السرعة
                <select
                  value={speed}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setSpeed(v);
                    player.setRate(v);
                  }}
                >
                  {PLAYBACK_SPEEDS.map((n) => (
                    <option key={n} value={n}>
                      {toArabicDigits(String(n))}×
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="quick-toggles-grid">
              <button
                type="button"
                className={tajweed ? 'sheet-toggle active' : 'sheet-toggle'}
                onClick={onToggleTajweed}
              >
                تلوين التجويد
              </button>
              <button
                type="button"
                className={hifz ? 'sheet-toggle active' : 'sheet-toggle'}
                onClick={() => setHifz(!hifz)}
              >
                {hifz ? <IconEye size={15} /> : <IconEyeOff size={15} />}
                {hifz ? 'إظهار النص' : 'إخفاء للحفظ'}
              </button>
              <button
                type="button"
                className={autoScrollSpeed > 0 ? 'sheet-toggle active' : 'sheet-toggle'}
                onClick={() => setAutoScrollSpeed(((autoScrollSpeed + 1) % 4) as 0 | 1 | 2 | 3)}
              >
                <IconScroll size={15} />
                {autoScrollSpeed === 0 ? 'تمرير تلقائي' : `تمرير ×${toArabicDigits(autoScrollSpeed)}`}
              </button>
              <button
                type="button"
                className="sheet-toggle"
                onClick={() => {
                  setToolsSheetOpen(false);
                  setShowHifzTest(true);
                }}
              >
                <IconGraduation size={15} /> اختبار حفظ
              </button>
              <button
                type="button"
                className="sheet-toggle"
                onClick={() => {
                  setToolsSheetOpen(false);
                  setShowRecite(true);
                }}
              >
                <IconMic size={15} /> تسميع صوتي
              </button>
            </div>

            <div className="sheet-section-label">تكرار مقطع من الورقة الحالية</div>
            <div className="qiyam-row">
              <label style={{ maxWidth: 92 }}>
                من آية
                <input
                  type="number"
                  min={1}
                  value={rangeFrom}
                  onChange={(e) => setRangeFrom(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label style={{ maxWidth: 92 }}>
                إلى آية
                <input
                  type="number"
                  min={1}
                  value={rangeTo}
                  onChange={(e) => setRangeTo(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label style={{ maxWidth: 92 }}>
                تكرار
                <select value={rangeLoopCount} onChange={(e) => setRangeLoopCount(Number(e.target.value))}>
                  {[1, 2, 3, 5, 7, 10].map((n) => (
                    <option key={n} value={n}>
                      ×{toArabicDigits(n)}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="btn btn-primary sm" onClick={playRange}>
                <IconRepeat size={14} /> تشغيل
              </button>
            </div>
          </div>
        </div>
      )}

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

      {showHifzTest && (
        <HifzTestModal chapters={chapters} reciterId={reciterId} onClose={() => setShowHifzTest(false)} />
      )}

      {showRecite && (
        <RecitationModal
          chapters={chapters}
          segments={segmentsFromPages(pages.map((p) => pageData[p]))}
          onClose={() => setShowRecite(false)}
        />
      )}
    </div>
  );
}
