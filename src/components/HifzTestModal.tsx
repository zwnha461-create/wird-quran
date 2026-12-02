import { useCallback, useEffect, useState } from 'react';
import { chapterName, fetchPage, type ApiVerse, type ChapterInfo } from '../lib/api';
import { ayahAudioUrl, player } from '../lib/audio';
import { JUZ_RANGES } from '../lib/quranMeta';
import { toArabicDigits } from '../lib/store';
import { IconCheck, IconClose, IconEye, IconGraduation, IconPlay, IconShuffle } from './Icons';

interface Props {
  chapters: ChapterInfo[];
  reciterId: string;
  onClose: () => void;
}

export default function HifzTestModal({ chapters, reciterId, onClose }: Props) {
  const [juz, setJuz] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verse, setVerse] = useState<ApiVerse | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [stats, setStats] = useState({ mastered: 0, review: 0 });

  const pickRandomAyah = useCallback(async (targetJuz: number) => {
    setLoading(true);
    setError(null);
    setRevealed(false);
    player.stop();
    try {
      const range = JUZ_RANGES.find((r) => r.juz === targetJuz) ?? JUZ_RANGES[29];
      const randomPage =
        range.startPage + Math.floor(Math.random() * (range.endPage - range.startPage + 1));
      const data = await fetchPage(randomPage);
      const candidates = data.verses.filter((v) => v.text_uthmani.split(/\s+/).length >= 4);
      const list = candidates.length > 0 ? candidates : data.verses;
      const chosen = list[Math.floor(Math.random() * list.length)];
      setVerse(chosen);
    } catch {
      setError('تعذّر تحميل آية للاختبار الآن — تحقق من الاتصال بالإنترنت.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void pickRandomAyah(juz);
    return () => player.stop();
  }, [juz, pickRandomAyah]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const words = verse ? verse.text_uthmani.split(/\s+/) : [];
  const cueWords = words.slice(0, Math.min(3, words.length)).join(' ');
  const restWords = words.slice(Math.min(3, words.length)).join(' ');
  const totalTested = stats.mastered + stats.review;
  const accuracy = totalTested > 0 ? Math.round((stats.mastered / totalTested) * 100) : 0;

  return (
    <div className="modal-backdrop sheet-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card bottom-sheet hifz-test-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="modal-head">
          <div className="modal-title-group">
            <span className="modal-icon">
              <IconGraduation size={19} />
            </span>
            <div>
              <h3>اختبار الحفظ العشوائي</h3>
              <span className="hint small">اختبر استدعاءك من مواضع متفرقة دون تتابع خطّي</span>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <IconClose size={18} />
          </button>
        </div>

        <div className="qiyam-row">
          <label className="grow">
            نطاق الاختبار (الجزء)
            <select value={juz} onChange={(e) => setJuz(Number(e.target.value))}>
              {JUZ_RANGES.map((r) => (
                <option key={r.juz} value={r.juz}>
                  الجزء {toArabicDigits(r.juz)} — {r.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={loading}
            onClick={() => void pickRandomAyah(juz)}
          >
            <IconShuffle size={16} /> آية أخرى
          </button>
        </div>

        {totalTested > 0 && (
          <div className="test-score-bar">
            <span>متقن: {toArabicDigits(stats.mastered)}</span>
            <span>للمراجعة: {toArabicDigits(stats.review)}</span>
            <strong>الدقة: {toArabicDigits(accuracy)}٪</strong>
          </div>
        )}

        <div className="test-stage">
          {loading && <div className="shimmer-block">جارٍ اختيار موضع عشوائي…</div>}
          {error && <p className="hint danger">{error}</p>}
          {!loading && verse && (
            <>
              <div className="badge-soft" style={{ marginBottom: 12 }}>
                سورة {chapterName(chapters, verse.chapter_id)} — الآية {toArabicDigits(verse.verse_number)}
              </div>
              <p className="test-ayah-text">
                <span className="test-cue">{cueWords} </span>
                <span className={revealed ? 'test-rest revealed' : 'test-rest blurred'}>{restWords}</span>{' '}
                <span className="ayah-medallion">﴿{toArabicDigits(verse.verse_number)}﴾</span>
              </p>
              {!revealed && <p className="hint small">أكمل الآية غيبًا ثم اضغط «كشف الآية» للتحقق.</p>}
            </>
          )}
        </div>

        {verse && !loading && (
          <div className="modal-actions">
            {!revealed ? (
              <button type="button" className="btn btn-primary full" onClick={() => setRevealed(true)}>
                <IconEye size={17} /> كشف الآية للتحقق
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setStats((s) => ({ ...s, mastered: s.mastered + 1 }));
                    void pickRandomAyah(juz);
                  }}
                >
                  <IconCheck size={16} /> أتقنتها — التالي
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setStats((s) => ({ ...s, review: s.review + 1 }));
                    void pickRandomAyah(juz);
                  }}
                >
                  تحتاج مراجعة — التالي
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                player.play(
                  ayahAudioUrl(verse.chapter_id, verse.verse_number, reciterId),
                  `ayah:${verse.verse_key}`,
                  undefined,
                  1,
                  `سورة ${chapterName(chapters, verse.chapter_id)} • الآية ${toArabicDigits(verse.verse_number)}`
                )
              }
            >
              <IconPlay size={16} /> استماع
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
