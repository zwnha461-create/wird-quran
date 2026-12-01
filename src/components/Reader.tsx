import { useCallback, useEffect, useRef, useState } from 'react';
import MushafPage from './MushafPage';
import AudioDock from './AudioDock';
import TafsirModal from './TafsirModal';
import AyahCardModal, { type ShareableAyah } from './AyahCardModal';
import { fetchPage, fetchChapters, chapterName, type PageData, type ChapterInfo, type ApiVerse } from '../lib/api';
import { player, ayahAudioUrl } from '../lib/audio';
import { RECITERS } from '../lib/quranMeta';
import { toArabicDigits, type ReadingMode, type ThemeName, type Wird } from '../lib/store';
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconPhone,
  IconPlay,
  IconShuffle,
  IconStop,
  IconTablet,
  IconTrash,
} from './Icons';

interface Props {
  wird: Wird;
  reviewMode: boolean;
  readingMode: ReadingMode;
  theme: ThemeName;
  reciterId: string;
  onReciter: (id: string) => void;
  onToggleMode: () => void;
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
  onTrackMinute: () => void;
  onNotify: (msg: string) => void;
}

export default function Reader({
  wird,
  reviewMode,
  readingMode,
  theme,
  reciterId,
  onReciter,
  onToggleMode,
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
  const [tafsirTarget, setTafsirTarget] = useState<{ verse: ApiVerse; surahName: string } | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareableAyah | null>(null);
  const seqRef = useRef<{ list: { chapterId: number; verseNumber: number; key: string }[]; index: number } | null>(
    null
  );

  const safeIdx = Math.min(idx, Math.max(0, pages.length - 1));
  const page = pages[safeIdx];

  // احتساب دقائق القراءة تلقائيًا كل ٦٠ ثانية أثناء فتح القارئ
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') onTrackMinute();
    }, 60000);
    return () => window.clearInterval(id);
  }, [onTrackMinute]);

  // اختصارات لوحة المفاتيح للتنقل بين الصفحات
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tafsirTarget || shareTarget) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowLeft' && safeIdx < pages.length - 1) setIdx((i) => i + 1);
      if (e.key === 'ArrowRight' && safeIdx > 0) setIdx((i) => i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [safeIdx, pages.length, tafsirTarget, shareTarget]);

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
    if (pages[safeIdx + 1]) void load(pages[safeIdx + 1]);
    if (pages[safeIdx - 1]) void load(pages[safeIdx - 1]);
  }, [page, safeIdx, pages, load]);

  useEffect(() => {
    fetchChapters()
      .then(setChapters)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    return () => {
      player.stop();
    };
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

  const playFromPage = useCallback(
    (fromIndex: number) => {
      const d = pageData[page];
      if (!d) return;
      const list = d.verses.map((v) => ({
        chapterId: v.chapter_id,
        verseNumber: v.verse_number,
        key: `ayah:${v.verse_key}`,
      }));
      playAyahAt(list, fromIndex);
    },
    [page, pageData, playAyahAt]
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

  const progressPct = pages.length > 0 ? Math.round(((safeIdx + 1) / pages.length) * 100) : 0;

  return (
    <div className={`reader ${readingMode === 'ipad' ? 'mode-wide' : 'mode-narrow'}`}>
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
          <button type="button" className="tool-btn" onClick={onToggleMode} title="تبديل عرض الصفحة">
            {readingMode === 'ipad' ? <IconPhone size={16} /> : <IconTablet size={16} />}
            <span className="hide-xs">{readingMode === 'ipad' ? 'جوال' : 'واسع'}</span>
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
        </div>
      </div>

      <div className="reader-meta-card">
        <div className="reader-meta-row">
          <div>
            <span className="badge-soft">{reviewMode ? 'مراجعة ورد سابق' : 'وردك الحالي'}</span>
            <strong className="reader-page-counter">
              الصفحة {toArabicDigits(safeIdx + 1)} من {toArabicDigits(pages.length)}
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
              className={i === safeIdx ? 'thumb active' : i < safeIdx ? 'thumb passed' : 'thumb'}
              onClick={() => setIdx(i)}
            >
              {toArabicDigits(p)}
            </button>
          ))}
        </div>
      </div>

      <MushafPage
        page={page}
        data={pageData[page] ?? null}
        error={!!errors[page]}
        onRetry={(p) => void load(p)}
        chapters={chapters}
        playingKey={playingKey}
        setPlayingKey={setPlayingKey}
        playAyahSequence={(_verses, fromIndex) => playFromPage(fromIndex)}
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
      />

      <div className="reader-nav">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={safeIdx === 0}
          onClick={() => setIdx(safeIdx - 1)}
        >
          <IconChevronRight size={17} /> الصفحة السابقة
        </button>

        {safeIdx >= pages.length - 1 && !reviewMode && onExtend ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canExtend}
            onClick={() => {
              onExtend();
              setTimeout(() => setIdx(pages.length), 30);
            }}
          >
            تمديد للصفحة {toArabicDigits(page + 1)} <IconChevronLeft size={17} />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={safeIdx >= pages.length - 1}
            onClick={() => setIdx(safeIdx + 1)}
          >
            الصفحة التالية <IconChevronLeft size={17} />
          </button>
        )}
      </div>

      {safeIdx >= pages.length - 1 && !reviewMode && onExtend && (
        <p className="hint small extend-hint">
          {canExtend
            ? 'أنهيت صفحات وردك؟ يمكنك التمديد للصفحة التالية مباشرة لتُحتسب ضمن نفس الورد.'
            : extendBlockReason ?? ''}
        </p>
      )}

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
    </div>
  );
}
