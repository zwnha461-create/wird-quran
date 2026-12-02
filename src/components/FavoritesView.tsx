import { useMemo, useState } from 'react';
import { ayahAudioUrl, player } from '../lib/audio';
import { BOOKMARK_SLOTS, HIGHLIGHT_COLORS, type HighlightColor } from '../lib/quranMeta';
import {
  formatShortDateAr,
  toArabicDigits,
  type BookmarkEntry,
  type BookmarkSlotId,
  type Favorite,
} from '../lib/store';
import AyahCardModal, { type ShareableAyah } from './AyahCardModal';
import {
  IconBookOpen,
  IconBookmark,
  IconDownload,
  IconPlay,
  IconSearch,
  IconShare,
  IconStar,
  IconTrash,
} from './Icons';

interface Props {
  favorites: Favorite[];
  bookmarks: Record<BookmarkSlotId, BookmarkEntry | null>;
  highlights: Record<string, HighlightColor>;
  reciterId: string;
  onUpdateNote: (id: string, note: string) => void;
  onRemove: (id: string) => void;
  onClearBookmark: (slot: BookmarkSlotId) => void;
  onRemoveHighlight: (verseKey: string) => void;
  onOpenPage: (page: number, verseKey?: string) => void;
  onNotify: (msg: string) => void;
}

export default function FavoritesView({
  favorites,
  bookmarks,
  highlights,
  reciterId,
  onUpdateNote,
  onRemove,
  onClearBookmark,
  onRemoveHighlight,
  onOpenPage,
  onNotify,
}: Props) {
  const [subTab, setSubTab] = useState<'favorites' | 'bookmarks' | 'highlights'>('favorites');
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

  const highlightEntries = useMemo(() => Object.entries(highlights), [highlights]);
  const activeBookmarksCount = useMemo(
    () => Object.values(bookmarks).filter(Boolean).length,
    [bookmarks]
  );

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

  return (
    <div className="fav-list">
      <div className="style-pills">
        <button
          type="button"
          className={subTab === 'favorites' ? 'pill active' : 'pill'}
          onClick={() => setSubTab('favorites')}
        >
          المفضلة والتدبّر ({toArabicDigits(favorites.length)})
        </button>
        <button
          type="button"
          className={subTab === 'bookmarks' ? 'pill active' : 'pill'}
          onClick={() => setSubTab('bookmarks')}
        >
          الفواصل الملوّنة ({toArabicDigits(activeBookmarksCount)})
        </button>
        <button
          type="button"
          className={subTab === 'highlights' ? 'pill active' : 'pill'}
          onClick={() => setSubTab('highlights')}
        >
          التظليلات ({toArabicDigits(highlightEntries.length)})
        </button>
      </div>

      {subTab === 'bookmarks' && (
        <div className="bookmarks-grid">
          {BOOKMARK_SLOTS.map((slot) => {
            const bm = bookmarks[slot.id];
            return (
              <div key={slot.id} className="card bookmark-card">
                <div className="bookmark-head">
                  <span className="bm-badge" style={{ color: slot.color }}>
                    <IconBookmark size={18} filled={!!bm} />
                    <strong>{slot.label}</strong>
                  </span>
                  {bm && <span className="badge-soft">صفحة {toArabicDigits(bm.page)}</span>}
                </div>
                {bm ? (
                  <>
                    <p className="hint small">
                      {bm.surahName ? `سورة ${bm.surahName}` : `صفحة ${toArabicDigits(bm.page)}`}
                      {bm.verseKey ? ` — الآية ${toArabicDigits(bm.verseKey.split(':')[1] ?? '')}` : ''} • حُفظ{' '}
                      {formatShortDateAr(bm.updatedAt)}
                    </p>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-primary sm"
                        onClick={() => onOpenPage(bm.page, bm.verseKey)}
                      >
                        <IconBookOpen size={14} /> فتح الموضع
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost sm danger"
                        onClick={() => onClearBookmark(slot.id)}
                      >
                        إزالة
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="hint small">
                    فارغ — انقر على رقم أي آية ﴿١﴾ أثناء القراءة لحفظها في «{slot.label}».
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'highlights' && (
        <>
          {highlightEntries.length === 0 ? (
            <div className="card empty-state">
              <h3>لا توجد آيات مظلّلة بعد</h3>
              <p className="hint">انقر على رقم أي آية ﴿١﴾ في المصحف لتظليلها باللون المناسب (تدبّر، بشارة، دعاء، مراجعة).</p>
            </div>
          ) : (
            highlightEntries.map(([vKey, colorId]) => {
              const meta = HIGHLIGHT_COLORS.find((c) => c.id === colorId);
              return (
                <div key={vKey} className="card history-item">
                  <div className="history-title-row">
                    <span className="color-dot" style={{ background: meta?.hex ?? '#c59b38' }} />
                    <strong>الآية {toArabicDigits(vKey.replace(':', ' : '))}</strong>
                    <span className="badge-soft">{meta?.label ?? colorId}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost sm danger"
                    onClick={() => onRemoveHighlight(vKey)}
                  >
                    إزالة التظليل
                  </button>
                </div>
              );
            })
          )}
        </>
      )}

      {subTab === 'favorites' && (
        <>
          {favorites.length === 0 ? (
            <div className="card empty-state">
              <div className="empty-icon">
                <IconStar size={30} />
              </div>
              <h3>مفكرة التدبّر والمفضلة</h3>
              <p className="hint">
                لم تحفظ أي آية بعد — أثناء القراءة انقر على رقم الآية ﴿١﴾ ثم اختر «مفضلة وتدبّر».
              </p>
            </div>
          ) : (
            <>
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
                        <button type="button" className="btn btn-ghost sm" onClick={() => onOpenPage(f.page, f.verseKey)}>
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
            </>
          )}
        </>
      )}

      {shareTarget && (
        <AyahCardModal ayah={shareTarget} onClose={() => setShareTarget(null)} onNotify={onNotify} />
      )}
    </div>
  );
}
