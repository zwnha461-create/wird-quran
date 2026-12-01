import { useEffect, useState } from 'react';
import { fetchTafsir, type ApiVerse } from '../lib/api';
import { toArabicDigits } from '../lib/store';
import { IconClose, IconCopy, IconPlay, IconTafsir } from './Icons';

interface Props {
  verse: ApiVerse;
  surahName: string;
  onClose: () => void;
  onPlay?: () => void;
  onCopy?: (text: string) => void;
}

export default function TafsirModal({ verse, surahName, onClose, onPlay, onCopy }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tafsir, setTafsir] = useState<{ source: string; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchTafsir(verse.verse_key)
      .then((res) => {
        if (active) setTafsir(res);
      })
      .catch(() => {
        if (active) setError('تعذّر جلب التفسير الآن — تحقق من الاتصال بالإنترنت.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [verse.verse_key]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card tafsir-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title-group">
            <span className="modal-icon">
              <IconTafsir size={18} />
            </span>
            <div>
              <h3>
                سورة {surahName || toArabicDigits(verse.chapter_id)} — الآية {toArabicDigits(verse.verse_number)}
              </h3>
              <span className="hint small">{tafsir?.source ?? 'التفسير الميسّر'}</span>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <IconClose size={18} />
          </button>
        </div>

        <div className="tafsir-ayah-box">
          <p className="tafsir-ayah-text">
            {verse.text_uthmani} <span className="ayah-medallion">﴿{toArabicDigits(verse.verse_number)}﴾</span>
          </p>
        </div>

        <div className="tafsir-body">
          {loading && <div className="shimmer-block">جارٍ تحميل التفسير الميسّر…</div>}
          {error && <p className="hint danger">{error}</p>}
          {!loading && tafsir && <p className="tafsir-text">{tafsir.text}</p>}
        </div>

        <div className="modal-actions">
          {onPlay && (
            <button type="button" className="btn btn-primary" onClick={onPlay}>
              <IconPlay size={16} /> استماع للآية
            </button>
          )}
          {tafsir && onCopy && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                onCopy(
                  `${verse.text_uthmani} ﴿${toArabicDigits(verse.verse_number)}﴾ — سورة ${surahName}\n\nالتفسير الميسّر: ${tafsir.text}`
                )
              }
            >
              <IconCopy size={16} /> نسخ الآية والتفسير
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
