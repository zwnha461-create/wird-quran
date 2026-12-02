import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchPage, chapterName, type PageData, type ChapterInfo, type ApiVerse } from '../lib/api';
import { player, wordAudioUrl } from '../lib/audio';
import {
  BOOKMARK_SLOTS,
  HIGHLIGHT_COLORS,
  juzForPage,
  type HighlightColor,
} from '../lib/quranMeta';
import { toArabicDigits, type BookmarkSlotId } from '../lib/store';
import {
  CornerFiligree,
  IconBookmark,
  IconClose,
  IconCopy,
  IconPlay,
  IconShare,
  IconStar,
  IconTafsir,
  OrnamentRosette,
} from './Icons';

interface Props {
  page: number;
  data: PageData | null;
  error: boolean;
  onRetry: (page: number) => void;
  chapters: ChapterInfo[];
  playingKey: string | null;
  setPlayingKey: (k: string | null) => void;
  playAyahSequence: (verses: { chapterId: number; verseNumber: number; key: string }[], fromIndex: number) => void;
  onFavorite: (page: number, verse: ApiVerse) => void;
  isFavorite: (verseKey: string) => boolean;
  highlights?: Record<string, HighlightColor>;
  onHighlight?: (verseKey: string, color: HighlightColor | null) => void;
  onSetBookmark?: (slot: BookmarkSlotId, page: number, verseKey: string, surahName: string) => void;
  onTafsir?: (verse: ApiVerse, surahName: string) => void;
  onShareAyah?: (verse: ApiVerse, surahName: string) => void;
  onCopyAyah?: (verse: ApiVerse) => void;
  highlightKey?: string | null;
  hifzMode?: boolean;
  tajweedMode?: boolean;
  compact?: boolean;
  /** عرض مدمج داخل صفحة قيام واحدة (تُخفى الترويسة/التذييل والبطاقة عبر CSS) */
  bare?: boolean;
}

const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

/** تحويل آمن لنص التجويد القادم من Quran.com إلى عناصر React بدون dangerouslySetInnerHTML */
function renderTajweedNodes(rawHtml: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = /<tajweed\s+class=["']?([a-zA-Z0-9_-]+)["']?[^>]*>([\s\S]*?)<\/tajweed>/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;
  while ((match = regex.exec(rawHtml)) !== null) {
    if (match.index > lastIdx) {
      const plain = rawHtml.slice(lastIdx, match.index).replace(/<[^>]+>/g, '');
      if (plain) nodes.push(<span key={`p-${keyIdx++}`}>{plain}</span>);
    }
    const cls = match[1];
    const inner = match[2].replace(/<[^>]+>/g, '');
    nodes.push(
      <span key={`t-${keyIdx++}`} className={`tj tj-${cls}`}>
        {inner}
      </span>
    );
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < rawHtml.length) {
    const tail = rawHtml.slice(lastIdx).replace(/<[^>]+>/g, '');
    if (tail) nodes.push(<span key={`e-${keyIdx++}`}>{tail}</span>);
  }
  return nodes;
}

export default function MushafPage({
  page,
  data,
  error,
  onRetry,
  chapters,
  playingKey,
  setPlayingKey,
  playAyahSequence,
  onFavorite,
  isFavorite,
  highlights,
  onHighlight,
  onSetBookmark,
  onTafsir,
  onShareAyah,
  onCopyAyah,
  highlightKey,
  hifzMode,
  tajweedMode,
  compact,
  bare,
}: Props) {
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [activePopover, setActivePopover] = useState<ApiVerse | null>(null);

  const toggleReveal = (key: string) =>
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const ayahSeq = useMemo(
    () =>
      (data?.verses ?? []).map((v) => ({
        chapterId: v.chapter_id,
        verseNumber: v.verse_number,
        key: `ayah:${v.verse_key}`,
      })),
    [data]
  );

  const juz = useMemo(() => juzForPage(page), [page]);

  useEffect(() => {
    if (!data) void fetchPage(page).catch(() => undefined);
  }, [page, data]);

  // تمرير ناعم للآية المتلوّة لتبقى في منتصف الشاشة
  useEffect(() => {
    if (!playingKey || !playingKey.startsWith('ayah:')) return;
    const key = playingKey.slice(5);
    const el = document.querySelector(`[data-ayah="${key}"]`);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [playingKey]);

  if (error && !data) {
    if (bare) {
      return (
        <span className="page-inline-status error">
          تعذّر تحميل الصفحة {toArabicDigits(page)}{' '}
          <button type="button" className="btn btn-ghost sm" onClick={() => onRetry(page)}>
            إعادة المحاولة
          </button>
        </span>
      );
    }
    return (
      <div className="page-card">
        <div className="page-status error">
          <p>تعذّر تحميل الصفحة {toArabicDigits(page)}</p>
          <button type="button" className="btn btn-ghost" onClick={() => onRetry(page)}>
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    if (bare) {
      return <span className="page-inline-status">جارٍ تحميل الصفحة {toArabicDigits(page)}…</span>;
    }
    return (
      <div className="page-card">
        <div className="page-status">
          <div className="shimmer-lines">
            <span />
            <span />
            <span />
            <span />
          </div>
          <p className="hint small">جارٍ تحميل الصفحة {toArabicDigits(page)}…</p>
        </div>
      </div>
    );
  }

  const pageSurahNames = Array.from(
    new Set(data.verses.map((v) => chapterName(chapters, v.chapter_id)).filter(Boolean))
  );

  type Block =
    | { type: 'surah'; chapterId: number; name: string; showBasmala: boolean }
    | { type: 'verse'; verse: ApiVerse };

  const blocks: Block[] = [];
  for (const verse of data.verses) {
    if (verse.verse_number === 1) {
      const ch = chapters.find((c) => c.id === verse.chapter_id);
      const showBasmala =
        verse.chapter_id !== 1 && verse.chapter_id !== 9 && (ch ? ch.bismillah_pre : true);
      blocks.push({
        type: 'surah',
        chapterId: verse.chapter_id,
        name: chapterName(chapters, verse.chapter_id),
        showBasmala,
      });
    }
    blocks.push({ type: 'verse', verse });
  }

  const activeSurahName = activePopover ? chapterName(chapters, activePopover.chapter_id) : '';
  const activeSeqIndex = activePopover
    ? ayahSeq.findIndex((s) => s.key === `ayah:${activePopover.verse_key}`)
    : -1;

  return (
    <article
      className={`page-card mushaf-frame page-enter${compact ? ' compact-page' : ''}${bare ? ' bare-page' : ''}`}
    >
      {!bare && (
        <>
          <CornerFiligree className="corner-orn tl" />
          <CornerFiligree className="corner-orn tr" />
          <CornerFiligree className="corner-orn bl" />
          <CornerFiligree className="corner-orn br" />
        </>
      )}

      {!bare && <div className="page-head">
        <span className="page-meta-pill">
          {pageSurahNames.length > 0 ? `سورة ${pageSurahNames.join(' • ')}` : `صفحة ${toArabicDigits(page)}`}
        </span>
        <span className="page-meta-center">صفحة {toArabicDigits(page)}</span>
        <span className="page-meta-pill">الجزء {toArabicDigits(juz.juz)}</span>
      </div>}

      {tajweedMode && (
        <div className="tajweed-legend">
          <span className="tj-dot ghunnah">غنة وإدغام</span>
          <span className="tj-dot ikhafa">إخفاء وإقلاب</span>
          <span className="tj-dot qalaqah">قلقلة</span>
          <span className="tj-dot madda">مدود</span>
        </div>
      )}

      {!data.wordsVerified && !tajweedMode && (
        <div className="page-note-bar">نطق الكلمات المفردة غير متاح في هذه الصفحة — تلاوة الآيات متاحة.</div>
      )}

      <div className="mushaf-text" dir="rtl">
        {blocks.map((b, i) => {
          if (b.type === 'surah') {
            return (
              <div key={`s${b.chapterId}-${i}`} className="surah-block">
                <div className="surah-banner">
                  <OrnamentRosette size={16} />
                  <span>سورة {b.name || toArabicDigits(b.chapterId)}</span>
                  <OrnamentRosette size={16} />
                </div>
                {b.showBasmala && <div className="basmala">{BASMALA}</div>}
              </div>
            );
          }

          const verse = b.verse;
          const words = verse.words
            .filter((w) => w.char_type_name === 'word')
            .sort((a, b2) => a.position - b2.position);
          const ayahKey = `ayah:${verse.verse_key}`;
          const isPlaying = playingKey === ayahKey;
          const fav = isFavorite(verse.verse_key);
          const hlColor = highlights?.[verse.verse_key];
          const hidden = !!hifzMode && !revealed.has(verse.verse_key) && !isPlaying;

          const ayahClasses = [
            'ayah',
            isPlaying ? 'playing' : '',
            highlightKey === verse.verse_key ? 'highlight' : '',
            hlColor ? `hl-${hlColor}` : '',
            hidden ? 'hifz-hidden' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <span
              key={verse.verse_key}
              className={ayahClasses}
              data-ayah={verse.verse_key}
              onClick={hifzMode ? () => toggleReveal(verse.verse_key) : undefined}
              title={hidden ? 'انقر لإظهار الآية' : undefined}
            >
              {tajweedMode && verse.text_uthmani_tajweed && !hifzMode ? (
                <span className="word plain">{renderTajweedNodes(verse.text_uthmani_tajweed)} </span>
              ) : (
                words.map((w) => {
                  const wKey = `word:${w.location}`;
                  if (!data.wordsVerified || hifzMode) {
                    return (
                      <span key={w.location} className="word plain">
                        {w.text_uthmani}{' '}
                      </span>
                    );
                  }
                  return (
                    <span
                      key={w.location}
                      className={playingKey === wKey ? 'word tappable playing-word' : 'word tappable'}
                      onClick={() => {
                        player.play(
                          wordAudioUrl(verse.chapter_id, verse.verse_number, w.position),
                          wKey,
                          () => setPlayingKey(null),
                          1,
                          `نطق كلمة: ${w.text_uthmani}`
                        );
                        setPlayingKey(wKey);
                      }}
                    >
                      {w.text_uthmani}{' '}
                    </span>
                  );
                })
              )}

              <button
                type="button"
                className={fav ? 'ayah-end starred' : 'ayah-end'}
                title="انقر لخيارات الآية (تلاوة، تفسير، تظليل، فاصل، بطاقة)"
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePopover(verse);
                }}
              >
                ﴿{toArabicDigits(verse.verse_number)}﴾
              </button>{' '}
            </span>
          );
        })}
      </div>

      {!bare && (
        <div className="page-foot">
          <span className="page-foot-num">{toArabicDigits(page)}</span>
        </div>
      )}

      {/* القائمة العائمة / الشريحة السفلية لإجراءات الآية (صفحة مصحف صافية بلا زحام) */}
      {activePopover && (
        <div
          className="modal-backdrop sheet-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setActivePopover(null)}
        >
          <div className="modal-card bottom-sheet ayah-popover" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="modal-head">
              <div>
                <h3>
                  سورة {activeSurahName} — الآية {toArabicDigits(activePopover.verse_number)}
                </h3>
                <span className="hint small">صفحة {toArabicDigits(page)} • الجزء {toArabicDigits(juz.juz)}</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setActivePopover(null)}
                aria-label="إغلاق"
              >
                <IconClose size={18} />
              </button>
            </div>

            <div className="popover-preview">{activePopover.text_uthmani}</div>

            <div className="popover-actions-grid">
              <button
                type="button"
                className="popover-act primary"
                onClick={() => {
                  playAyahSequence(ayahSeq, Math.max(activeSeqIndex, 0));
                  setActivePopover(null);
                }}
              >
                <IconPlay size={17} />
                <span>تلاوة الآية</span>
              </button>

              {onTafsir && (
                <button
                  type="button"
                  className="popover-act"
                  onClick={() => {
                    const v = activePopover;
                    setActivePopover(null);
                    onTafsir(v, activeSurahName);
                  }}
                >
                  <IconTafsir size={17} />
                  <span>التفسير والترجمة</span>
                </button>
              )}

              <button
                type="button"
                className={isFavorite(activePopover.verse_key) ? 'popover-act active' : 'popover-act'}
                onClick={() => {
                  onFavorite(page, activePopover);
                  setActivePopover(null);
                }}
              >
                <IconStar size={17} filled={isFavorite(activePopover.verse_key)} />
                <span>{isFavorite(activePopover.verse_key) ? 'في المفضلة' : 'مفضلة وتدبّر'}</span>
              </button>

              {onShareAyah && (
                <button
                  type="button"
                  className="popover-act"
                  onClick={() => {
                    const v = activePopover;
                    setActivePopover(null);
                    onShareAyah(v, activeSurahName);
                  }}
                >
                  <IconShare size={17} />
                  <span>بطاقة PNG</span>
                </button>
              )}

              {onCopyAyah && (
                <button
                  type="button"
                  className="popover-act"
                  onClick={() => {
                    onCopyAyah(activePopover);
                    setActivePopover(null);
                  }}
                >
                  <IconCopy size={17} />
                  <span>نسخ الآية</span>
                </button>
              )}
            </div>

            {onHighlight && (
              <div className="popover-subrow">
                <span className="hint small">تظليل لوني:</span>
                <div className="color-dots">
                  {HIGHLIGHT_COLORS.map((c) => {
                    const isCur = highlights?.[activePopover.verse_key] === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className={isCur ? 'color-dot active' : 'color-dot'}
                        style={{ background: c.hex }}
                        title={c.label}
                        onClick={() => {
                          onHighlight(activePopover.verse_key, isCur ? null : c.id);
                          setActivePopover(null);
                        }}
                      />
                    );
                  })}
                  {highlights?.[activePopover.verse_key] && (
                    <button
                      type="button"
                      className="btn btn-ghost sm"
                      onClick={() => {
                        onHighlight(activePopover.verse_key, null);
                        setActivePopover(null);
                      }}
                    >
                      إزالة
                    </button>
                  )}
                </div>
              </div>
            )}

            {onSetBookmark && (
              <div className="popover-subrow">
                <span className="hint small">حفظ كفاصل:</span>
                <div className="bookmark-pills">
                  {BOOKMARK_SLOTS.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      className="bm-pill"
                      onClick={() => {
                        onSetBookmark(slot.id, page, activePopover.verse_key, activeSurahName);
                        setActivePopover(null);
                      }}
                    >
                      <span style={{ color: slot.color }}>
                        <IconBookmark size={14} filled />
                      </span>
                      <span>{slot.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
