import { useCallback, useEffect, useRef, useState } from 'react';
import MushafPage from './MushafPage';
import AudioDock from './AudioDock';
import TafsirModal from './TafsirModal';
import AyahCardModal, { type ShareableAyah } from './AyahCardModal';
import RecitationModal, { segmentsFromPages } from './RecitationModal';
import { fetchPage, fetchChapters, chapterName, type PageData, type ChapterInfo, type ApiVerse } from '../lib/api';
import { player, ayahAudioUrl } from '../lib/audio';
import { RECITERS, type HighlightColor } from '../lib/quranMeta';
import {
  toArabicDigits,
  type BookmarkSlotId,
  type ReadingMode,
  type ThemeName,
  type Wird,
} from '../lib/store';
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconColumns,
  IconMaximize,
  IconMic,
  IconMinimize,
  IconPlay,
  IconScroll,
  IconShuffle,
  IconStop,
  IconTrash,
} from './Icons';

interface Props {
  wird: Wird;
  reviewMode: boolean;
  readingMode: ReadingMode;
  spreadView: boolean;
  tajweed: boolean;
  theme: ThemeName;
  reciterId: string;
  highlights: Record<string, HighlightColor>;
  onReciter: (id: string) => void;
  onToggleSpread: () => void;
  onToggleTajweed: () => void;
  onTheme: (t: ThemeName) => void;
  onFont: (delta: number) => void;
  onBack: () => void;
  onComplete: (() => void) | null;
  onReplace: (() => void) | null;
  onDelete: () => void;
  onExtend?: (() => void) | null;
  canExtend?: boolean;
  extendBlockReason?: string | null;
  onFavorite: (page: number, verse: ApiVerse) => void;
  isFavorite: (verseKey: string) => boolean;
  onHighlight: (verseKey: string, color: HighlightColor | null) => void;
  onSetBookmark: (slot: BookmarkSlotId, page: number, verseKey: string, surahName: string) => void;
  onVisitPage: (page: number) => void;
  onTrackMinute: () => void;
  onNotify: (msg: string) => void;
}

export default function Reader({
  wird,
  reviewMode,
  readingMode,
  spreadView,
  tajweed,
  theme,
  reciterId,
  highlights,
  onReciter,
  onToggleSpread,
  onToggleTajweed,
  onTheme,
  onFont,
  onBack,
  onComplete,
  onReplace,
  onDelete,
  onExtend,
  canExtend,
  extendBlockReason,
  onFavorite,
  isFavorite,
  onHighlight,
  onSetBookmark,
  onVisitPage,
  onTrackMinute,
  onNotify,
}: Props) {
  const pages = wird.pages;
  const [idx, setIdx] = useState(0);
  const [pageData, setPageData] = useState<Record<number, PageData>>({});
  const [errors, setErrors] = useState<Record<number, boolean>>({});
  const [chapters, setChapters] = useState<ChapterInfo[]>([]);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<0 | 1 | 2 | 3>(0);
  const [isDesktopSpreadCapable, setIsDesktopSpreadCapable] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 700
  );
  const [tafsirTarget, setTafsirTarget] = useState<{ verse: ApiVerse; surahName: string } | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareableAyah | null>(null);
  const [showRecite, setShowRecite] = useState(false);
  const seqRef = useRef<{ list: { chapterId: number; verseNumber: number; key: string }[]; index: number } | null>(
    null
  );

  useEffect(() => {
    const onResize = () => setIsDesktopSpreadCapable(window.innerWidth >= 700);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const safeIdx = Math.min(idx, Math.max(0, pages.length - 1));
  const useTwoPageSpread = spreadView && isDesktopSpreadCapable && safeIdx + 1 < pages.length;
  const step = useTwoPageSpread ? 2 : 1;
  const page = pages[safeIdx];
  const secondPage = useTwoPageSpread ? pages[safeIdx + 1] : null;

  useEffect(() => {
    if (page) onVisitPage(page);
  }, [page, onVisitPage]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') onTrackMinute();
    }, 60000);
    return () => window.clearInterval(id);
  }, [onTrackMinute]);

  // التمرير العمودي التلقائي (Auto-Scroll)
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tafsirTarget || shareTarget) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Escape' && zenMode) setZenMode(false);
      if (e.key === 'ArrowLeft' && safeIdx + step < pages.length) setIdx((i) => Math.min(pages.length - 1, i + step));
      if (e.key === 'ArrowRight' && safeIdx > 0) setIdx((i) => Math.max(0, i - step));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [safeIdx, step, pages.length, tafsirTarget, shareTarget, zenMode]);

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
    if (!page) return;
    void load(page);
    if (secondPage) void load(secondPage);
    if (pages[safeIdx + step]) void load(pages[safeIdx + step]);
    if (pages[safeIdx - 1]) void load(pages[safeIdx - 1]);
  }, [page, secondPage, safeIdx, step, pages, load]);

  useEffect(() => {
    fetchChapters()
      .then(setChapters)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    return () => player.stop();
  }, []);

  const stopSequence = useCallback(() => {
    seqRef.current = null;
    player.stop();
    setPlayingKey(null);
  }, []);

  const playAyahAt = useCallback(
    (list: { chapterId: number; verseNumber: number; key: string }[], index: number) => {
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
          if (seq) playAyahAt(seq.list, seq.index + 1);
        },
        player.rate,
        label
      );
      setPlayingKey(item.key);
    },
    [reciterId, chapters]
  );

  const playFromSpecificPage = useCallback(
    (targetPage: number, fromIndex: number) => {
      const d = pageData[targetPage];
      if (!d) return;
      const list = d.verses.map((v) => ({
        chapterId: v.chapter_id,
        verseNumber: v.verse_number,
        key: `ayah:${v.verse_key}`,
      }));
      playAyahAt(list, fromIndex);
    },
    [pageData, playAyahAt]
  );

  const playWholeWird = () => {
    if (playingKey) {
      stopSequence();
      return;
    }
    void (async () => {
      const list: { chapterId: number; verseNumber: number; key: string }[] = [];
      for (const p of pages) {
        const d = pageData[p] ?? (await fetchPage(p).catch(() => null));
        if (d) {
          for (const v of d.verses) {
            list.push({ chapterId: v.chapter_id, verseNumber: v.verse_number, key: `ayah:${v.verse_key}` });
          }
        }
      }
      if (list.length > 0) playAyahAt(list, 0);
    })();
  };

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

  const progressPct = pages.length > 0 ? Math.round(((Math.min(pages.length, safeIdx + step)) / pages.length) * 100) : 0;
  const atEnd = safeIdx + step >= pages.length;
  const lastVisiblePage = secondPage ?? page;

  return (
    <div className={`reader ${useTwoPageSpread ? 'mode-spread' : readingMode === 'ipad' ? 'mode-wide' : 'mode-narrow'}${zenMode ? ' zen-active' : ''}`}>
      {zenMode ? (
        <button
          type="button"
          className="zen-exit-pill glass"
          onClick={() => setZenMode(false)}
          title="الخروج من وضع الخشوع"
        >
          <IconMinimize size={16} /> إنهاء وضع الخشوع
        </button>
      ) : (
        <>
          <div className="reader-toolbar glass">
            <button type="button" className="tool-btn" onClick={onBack}>
              <IconChevronRight size={17} /> رجوع
            </button>

            <div className="tool-group">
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

              <button
                type="button"
                className={tajweed ? 'tool-btn active-toggle' : 'tool-btn'}
                onClick={onToggleTajweed}
                title="تلوين أحكام التجويد"
              >
                تجويد
              </button>

              <button
                type="button"
                className="tool-btn"
                onClick={() => setShowRecite(true)}
                title="تسميع ومتابعة حية بصوتك مع كشف أخطاء الحفظ"
              >
                <IconMic size={15} />
                <span className="hide-xs">التسميع</span>
              </button>

              <button
                type="button"
                className={autoScrollSpeed > 0 ? 'tool-btn active-toggle' : 'tool-btn'}
                onClick={() => setAutoScrollSpeed(((autoScrollSpeed + 1) % 4) as 0 | 1 | 2 | 3)}
                title="التمرير التلقائي"
              >
                <IconScroll size={15} />
                <span className="hide-xs">
                  {autoScrollSpeed === 0 ? 'تمرير' : `سرعة ${toArabicDigits(autoScrollSpeed)}`}
                </span>
              </button>

              <button
                type="button"
                className={spreadView ? 'tool-btn active-toggle' : 'tool-btn'}
                onClick={onToggleSpread}
                title="عرض صفحتين متقابلتين كالمصحف الورقي"
              >
                <IconColumns size={15} />
                <span className="hide-xs">صفحتان</span>
              </button>

              <button type="button" className="tool-btn" onClick={() => onFont(-0.1)} aria-label="تصغير الخط">
                أ−
              </button>
              <button type="button" className="tool-btn" onClick={() => onFont(0.1)} aria-label="تكبير الخط">
                أ+
              </button>

              <select
                className="tool-select"
                value={theme}
                onChange={(e) => onTheme(e.target.value as ThemeName)}
                aria-label="السمة"
              >
                <option value="light">نهاري</option>
                <option value="sepia">ورقي</option>
                <option value="dark">ليلي</option>
                <option value="oled">أسود OLED</option>
              </select>

              <button
                type="button"
                className="tool-btn"
                onClick={() => setZenMode(true)}
                title="وضع القراءة الخاشعة (إخفاء الأشرطة)"
              >
                <IconMaximize size={15} />
              </button>
            </div>
          </div>

          <div className="reader-meta-card">
            <div className="reader-meta-row">
              <div>
                <span className="badge-soft">{reviewMode ? 'مراجعة ورد سابق' : 'وردك الحالي'}</span>
                <strong className="reader-page-counter">
                  {secondPage
                    ? `الصفحتان ${toArabicDigits(safeIdx + 1)}–${toArabicDigits(safeIdx + 2)} من ${toArabicDigits(pages.length)}`
                    : `الصفحة ${toArabicDigits(safeIdx + 1)} من ${toArabicDigits(pages.length)}`}
                </strong>
              </div>
              <button type="button" className="btn btn-primary sm" onClick={playWholeWird}>
                {playingKey ? <IconStop size={15} /> : <IconPlay size={15} />}
                {playingKey ? 'إيقاف التلاوة' : 'تلاوة الورد كاملًا'}
              </button>
            </div>

            <div className="reader-progress-track">
              <div className="reader-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="thumb-strip">
              {pages.map((p, i) => (
                <button
                  key={p}
                  type="button"
                  className={
                    i === safeIdx || (secondPage && i === safeIdx + 1)
                      ? 'thumb active'
                      : i < safeIdx
                        ? 'thumb passed'
                        : 'thumb'
                  }
                  onClick={() => setIdx(i)}
                >
                  {toArabicDigits(p)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {spreadView && !useTwoPageSpread && !isDesktopSpreadCapable && safeIdx + 1 < pages.length && (
        <p className="hint small" style={{ textAlign: 'center', margin: '4px 0 10px' }}>
          وضع الصفحتين مفعّل — أدر جهازك أفقيًا لتظهر الصفحتان جنبًا لجنب.
        </p>
      )}

      <div className={useTwoPageSpread ? 'mushaf-spread' : 'mushaf-single'}>
        <MushafPage
          page={page}
          data={pageData[page] ?? null}
          error={!!errors[page]}
          onRetry={(p) => void load(p)}
          chapters={chapters}
          playingKey={playingKey}
          setPlayingKey={setPlayingKey}
          playAyahSequence={(_verses, fromIndex) => playFromSpecificPage(page, fromIndex)}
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
          tajweedMode={tajweed}
          compact={useTwoPageSpread}
        />

        {useTwoPageSpread && secondPage && (
          <>
            <div className="book-spine" aria-hidden="true" />
            <MushafPage
              page={secondPage}
              data={pageData[secondPage] ?? null}
              error={!!errors[secondPage]}
              onRetry={(p) => void load(p)}
              chapters={chapters}
              playingKey={playingKey}
              setPlayingKey={setPlayingKey}
              playAyahSequence={(_verses, fromIndex) => playFromSpecificPage(secondPage, fromIndex)}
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
              tajweedMode={tajweed}
              compact
            />
          </>
        )}
      </div>

      <div className="reader-nav">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={safeIdx === 0}
          onClick={() => setIdx(Math.max(0, safeIdx - step))}
        >
          <IconChevronRight size={17} /> السابق
        </button>

        {atEnd && !reviewMode && onExtend ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canExtend}
            onClick={() => {
              onExtend();
              setTimeout(() => setIdx(pages.length), 30);
            }}
          >
            تمديد للصفحة {toArabicDigits(lastVisiblePage + 1)} <IconChevronLeft size={17} />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={atEnd}
            onClick={() => setIdx(Math.min(pages.length - 1, safeIdx + step))}
          >
            التالي <IconChevronLeft size={17} />
          </button>
        )}
      </div>

      {!zenMode && atEnd && !reviewMode && onExtend && (
        <p className="hint small extend-hint">
          {canExtend
            ? 'أنهيت صفحات وردك؟ يمكنك التمديد للصفحة التالية مباشرة لتُحتسب ضمن نفس الورد.'
            : extendBlockReason ?? ''}
        </p>
      )}

      {!zenMode && (
        <div className="reader-actions">
          {!reviewMode && onComplete && (
            <button type="button" className="btn btn-primary big full" onClick={onComplete}>
              <IconCheck size={20} /> أتممت قراءة الورد
            </button>
          )}
          <div className="reader-actions-row">
            {!reviewMode && onReplace && (
              <button type="button" className="btn btn-ghost" onClick={onReplace}>
                <IconShuffle size={16} /> صفحات أخرى
              </button>
            )}
            {!confirmDelete ? (
              <button type="button" className="btn btn-ghost danger" onClick={() => setConfirmDelete(true)}>
                <IconTrash size={16} /> حذف الورد
              </button>
            ) : (
              <div className="confirm-inline">
                <span className="confirm-text">متأكد من الحذف؟</span>
                <button
                  type="button"
                  className="btn btn-danger sm"
                  onClick={() => {
                    setConfirmDelete(false);
                    onDelete();
                  }}
                >
                  نعم، احذف
                </button>
                <button type="button" className="btn btn-ghost sm" onClick={() => setConfirmDelete(false)}>
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <AudioDock reciterId={reciterId} onStop={stopSequence} />

      {tafsirTarget && (
        <TafsirModal
          verse={tafsirTarget.verse}
          surahName={tafsirTarget.surahName}
          onClose={() => setTafsirTarget(null)}
          onPlay={() => {
            const v = tafsirTarget.verse;
            playAyahAt([{ chapterId: v.chapter_id, verseNumber: v.verse_number, key: `ayah:${v.verse_key}` }], 0);
          }}
          onCopy={(txt) => void copyText(txt)}
        />
      )}

      {shareTarget && (
        <AyahCardModal ayah={shareTarget} onClose={() => setShareTarget(null)} onNotify={onNotify} />
      )}

      {showRecite && (
        <RecitationModal
          chapters={chapters}
          segments={segmentsFromPages(
            secondPage ? [pageData[page], pageData[secondPage]] : [pageData[page]]
          )}
          onClose={() => setShowRecite(false)}
        />
      )}
    </div>
  );
}
