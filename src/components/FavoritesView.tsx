import { useMemo, useState } from 'react';
import { ayahAudioUrl, player } from '../lib/audio';
import { formatShortDateAr, toArabicDigits, type Favorite } from '../lib/store';
import AyahCardModal, { type ShareableAyah } from './AyahCardModal';
import { IconBookOpen, IconDownload, IconPlay, IconSearch, IconShare, IconStar, IconTrash } from './Icons';

interface Props {
  favorites: Favorite[];
  reciterId: string;
  onUpdateNote: (id: string, note: string) => void;
  onRemove: (id: string) => void;
  onOpenPage: (page: number) => void;
  onNotify: (msg: string) => void;
}

export default function FavoritesView({
  favorites,
  reciterId,
  onUpdateNote,
  onRemove,
  onOpenPage,
  onNotify,
}: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [shareTarget, setShareTarget] = useState<ShareableAyah | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return favorites;
    return favorites.filter(
      (f) =>
        f.surahName.toLowerCase().includes(q) ||
        f.ayahText.toLowerCase().includes(q) ||
        f.note.toLowerCase().includes(q)
    );
  }, [favorites, query]);

  const exportNotes = () => {
    const lines = favorites.map(
      (f) =>
        `## سورة ${f.surahName} — الآية ${toArabicDigits(f.ayahNumber)} (صفحة ${toArabicDigits(f.page)})\n\n` +
        `> ${f.ayahText}\n\n` +
        (f.note ? `**ملاحظة التدبّر:** ${f.note}\n` : '')
    );
    const blob = new Blob([`# مفكرة التدبّر والمفضلة — ورد القرآن\n\n${lines.join('\n---\n\n')}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wird-quran-tadabbur.md';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('تم تصدير مفكرة التدبّر بنجاح');
  };

  const playFavorite = (f: Favorite) => {
    const [s, a] = f.verseKey.split(':').map(Number);
    if (!Number.isFinite(s) || !Number.isFinite(a)) return;
    player.play(
      ayahAudioUrl(s, a, reciterId),
      `ayah:${f.verseKey}`,
      undefined,
      1,
      `سورة ${f.surahName} • الآية ${toArabicDigits(f.ayahNumber)}`
    );
  };

  if (favorites.length === 0) {
    return (
      <div className="card empty-state">
        <div className="empty-icon">
          <IconStar size={30} />
        </div>
        <h3>مفكرة التدبّر والمفضلة</h3>
        <p className="hint">
          لم تحفظ أي آية بعد — أثناء القراءة اضغط أيقونة النجمة بجانب أي آية لحفظها هنا مع خواطرك وتدبّرك.
        </p>
      </div>
    );
  }

  return (
    <div className="fav-list">
      <section className="card fav-toolbar">
        <div className="search-input-wrap">
          <IconSearch size={17} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في المفضلة أو ملاحظات التدبّر…"
          />
        </div>
        <button type="button" className="btn btn-ghost sm" onClick={exportNotes}>
          <IconDownload size={16} /> تصدير المفكرة
        </button>
      </section>

      {filtered.length === 0 && (
        <div className="card empty-state">
          <p className="hint">لا توجد نتائج مطابقة للبحث «{query}».</p>
        </div>
      )}

      {filtered.map((f) => (
        <article key={f.id} className="card fav-card">
          <div className="fav-head">
            <div>
              <strong>
                سورة {f.surahName} — الآية {toArabicDigits(f.ayahNumber)}
              </strong>
              <span className="hint small"> • {formatShortDateAr(f.createdAt)}</span>
            </div>
            <span className="badge-soft">صفحة {toArabicDigits(f.page)}</span>
          </div>

          <p className="fav-text">
            {f.ayahText} <span className="ayah-medallion">﴿{toArabicDigits(f.ayahNumber)}﴾</span>
          </p>

          {editing === f.id ? (
            <div className="fav-edit">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="اكتب خاطرة أو فائدة تدبّرية…"
                rows={3}
              />
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary sm"
                  onClick={() => {
                    onUpdateNote(f.id, draft);
                    setEditing(null);
                    onNotify('تم حفظ ملاحظة التدبّر');
                  }}
                >
                  حفظ الملاحظة
                </button>
                <button type="button" className="btn btn-ghost sm" onClick={() => setEditing(null)}>
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <>
              {f.note && <div className="fav-note">{f.note}</div>}
              <div className="row">
                <button type="button" className="btn btn-ghost sm" onClick={() => playFavorite(f)}>
                  <IconPlay size={14} /> استماع
                </button>
                <button
                  type="button"
                  className="btn btn-ghost sm"
                  onClick={() => {
                    setDraft(f.note);
                    setEditing(f.id);
                  }}
                >
                  {f.note ? 'تعديل الملاحظة' : 'إضافة تدبّر'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost sm"
                  onClick={() =>
                    setShareTarget({
                      verseKey: f.verseKey,
                      surahName: f.surahName,
                      ayahNumber: f.ayahNumber,
                      text: f.ayahText,
                    })
                  }
                >
                  <IconShare size={14} /> بطاقة
                </button>
                <button type="button" className="btn btn-ghost sm" onClick={() => onOpenPage(f.page)}>
                  <IconBookOpen size={14} /> الصفحة
                </button>
                <button type="button" className="btn btn-ghost sm danger" onClick={() => onRemove(f.id)}>
                  <IconTrash size={14} /> إزالة
                </button>
              </div>
            </>
          )}
        </article>
      ))}

      {shareTarget && (
        <AyahCardModal ayah={shareTarget} onClose={() => setShareTarget(null)} onNotify={onNotify} />
      )}
    </div>
  );
}
