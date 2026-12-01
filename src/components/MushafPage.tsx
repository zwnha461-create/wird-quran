import { useEffect, useMemo, useState } from 'react';
import { fetchPage, chapterName, type PageData, type ChapterInfo, type ApiVerse } from '../lib/api';
import { player, wordAudioUrl } from '../lib/audio';
import { juzForPage } from '../lib/quranMeta';
import { toArabicDigits } from '../lib/store';
import { IconCopy, IconShare, IconStar, IconTafsir, OrnamentRosette } from './Icons';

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
  onTafsir?: (verse: ApiVerse, surahName: string) => void;
  onShareAyah?: (verse: ApiVerse, surahName: string) => void;
  onCopyAyah?: (verse: ApiVerse) => void;
  highlightKey?: string | null;
  hifzMode?: boolean;
  /** عرض مدمج بلا بطاقة/ترويسة/تذييل — لدمج عدة صفحات في صفحة واحدة (مصحف القيام) */
  bare?: boolean;
}

const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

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
  onTafsir,
  onShareAyah,
  onCopyAyah,
  highlightKey,
  hifzMode,
  bare,
}: Props) {
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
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

  // أسماء السور الظاهرة في هذه الصفحة لوضعها في الترويسة (مثل مصحف المدينة)
  const pageSurahNames = Array.from(
    new Set(data.verses.map((v) => chapterName(chapters, v.chapter_id)).filter(Boolean))
  );

  // نعرض بانر السورة والبسملة فقط عند الآية رقم ١ من السورة (وليس عند استكمال سورة في صفحة جديدة)
  type Block =
    | { type: 'surah'; chapterId: number; name: string; showBasmala: boolean }
    | { type: 'verse'; verse: ApiVerse };

  const blocks: Block[] = [];
  for (const verse of data.verses) {
    if (verse.verse_number === 1) {
      const ch = chapters.find((c) => c.id === verse.chapter_id);
      // الفاتحة (١) آيتها الأولى هي البسملة نفسها، والتوبة (٩) بلا بسملة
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

  const noteBar = !data.wordsVerified ? (
    <div className="page-note-bar">النقر على الكلمات المفردة غير متاح في هذه الصفحة — تلاوة الآيات متاحة.</div>
  ) : null;

  const textBlocks = (
    <>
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
          const sName = chapterName(chapters, verse.chapter_id);
          const words = verse.words
            .filter((w) => w.char_type_name === 'word')
            .sort((a, b2) => a.position - b2.position);
          const ayahKey = `ayah:${verse.verse_key}`;
          const isPlaying = playingKey === ayahKey;
          const seqIndex = ayahSeq.findIndex((s) => s.key === ayahKey);
          const fav = isFavorite(verse.verse_key);
          const hidden = !!hifzMode && !revealed.has(verse.verse_key) && !isPlaying;

          const ayahClasses = [
            'ayah',
            isPlaying ? 'playing' : '',
            highlightKey === verse.verse_key ? 'highlight' : '',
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
              {words.map((w) => {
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
              })}

              <span className="ayah-controls">
                <button
                  type="button"
                  className="ayah-end"
                  title="تشغيل تلاوة الآية"
                  onClick={(e) => {
                    e.stopPropagation();
                    playAyahSequence(ayahSeq, Math.max(seqIndex, 0));
                  }}
                >
                  ﴿{toArabicDigits(verse.verse_number)}﴾
                </button>
                <button
                  type="button"
                  className={fav ? 'ayah-mini-btn active' : 'ayah-mini-btn'}
                  title={fav ? 'إزالة من المفضلة' : 'إضافة للمفضلة والتدبّر'}
                  aria-label="المفضلة"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFavorite(page, verse);
                  }}
                >
                  <IconStar size={14} filled={fav} />
                </button>
                {onTafsir && (
                  <button
                    type="button"
                    className="ayah-mini-btn"
                    title="التفسير الميسّر"
                    aria-label="التفسير الميسّر"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTafsir(verse, sName);
                    }}
                  >
                    <IconTafsir size={14} />
                  </button>
                )}
                {onShareAyah && (
                  <button
                    type="button"
                    className="ayah-mini-btn"
                    title="تصميم بطاقة آية للمشاركة"
                    aria-label="بطاقة آية"
                    onClick={(e) => {
                      e.stopPropagation();
                      onShareAyah(verse, sName);
                    }}
                  >
                    <IconShare size={14} />
                  </button>
                )}
                {onCopyAyah && (
                  <button
                    type="button"
                    className="ayah-mini-btn"
                    title="نسخ الآية مع مرجعها"
                    aria-label="نسخ الآية"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCopyAyah(verse);
                    }}
                  >
                    <IconCopy size={14} />
                  </button>
                )}
              </span>{' '}
            </span>
          );
        })}
    </>
  );

  if (bare) {
    return (
      <span className="mushaf-flow-part">
        {noteBar}
        {textBlocks}
      </span>
    );
  }

  return (
    <article className="page-card mushaf-frame">
      <div className="page-head">
        <span className="page-meta-pill">
          {pageSurahNames.length > 0 ? `سورة ${pageSurahNames.join(' • ')}` : `صفحة ${toArabicDigits(page)}`}
        </span>
        <span className="page-meta-center">صفحة {toArabicDigits(page)}</span>
        <span className="page-meta-pill">الجزء {toArabicDigits(juz.juz)}</span>
      </div>

      {noteBar}

      <div className="mushaf-text" dir="rtl">
        {textBlocks}
      </div>

      <div className="page-foot">
        <span className="page-foot-num">{toArabicDigits(page)}</span>
      </div>
    </article>
  );
}
