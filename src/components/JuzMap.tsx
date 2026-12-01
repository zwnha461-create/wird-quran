import { useMemo, useState } from 'react';
import { JUZ_RANGES, type JuzRange } from '../lib/quranMeta';
import { toArabicDigits } from '../lib/store';

interface Props {
  readPages: number[];
  onOpenPage?: (page: number) => void;
}

export default function JuzMap({ readPages, onOpenPage }: Props) {
  const [selected, setSelected] = useState<JuzRange | null>(null);
  const readSet = useMemo(() => new Set(readPages), [readPages]);

  const stats = useMemo(
    () =>
      JUZ_RANGES.map((r) => {
        const total = r.endPage - r.startPage + 1;
        let done = 0;
        for (let p = r.startPage; p <= r.endPage; p++) {
          if (readSet.has(p)) done++;
        }
        const pct = Math.round((done / total) * 100);
        return { range: r, done, total, pct };
      }),
    [readSet]
  );

  const fullJuzCount = stats.filter((s) => s.pct === 100).length;
  const selectedStat = selected ? stats[selected.juz - 1] : null;

  return (
    <section className="card juz-card">
      <div className="section-head">
        <div>
          <h3>خريطة الأجزاء الثلاثين</h3>
          <p className="hint small">
            أتممت {toArabicDigits(fullJuzCount)} من {toArabicDigits(30)} جزءًا بالكامل — انقر على أي جزء لعرض تفاصيله.
          </p>
        </div>
      </div>

      <div className="juz-grid">
        {stats.map(({ range, pct }) => {
          const level = pct === 100 ? 'full' : pct >= 50 ? 'mid' : pct > 0 ? 'low' : 'none';
          const isSelected = selected?.juz === range.juz;
          return (
            <button
              key={range.juz}
              type="button"
              className={`juz-tile ${level}${isSelected ? ' selected' : ''}`}
              onClick={() => setSelected(isSelected ? null : range)}
              title={`الجزء ${toArabicDigits(range.juz)} (${range.name}) — ${toArabicDigits(pct)}٪`}
            >
              <span className="juz-num">{toArabicDigits(range.juz)}</span>
              <span className="juz-bar">
                <span className="juz-bar-fill" style={{ width: `${pct}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      {selectedStat && (
        <div className="juz-detail">
          <div className="juz-detail-info">
            <strong>
              الجزء {toArabicDigits(selectedStat.range.juz)} — {selectedStat.range.name}
            </strong>
            <span className="hint small">
              الصفحات {toArabicDigits(selectedStat.range.startPage)} – {toArabicDigits(selectedStat.range.endPage)} •
              قرأت {toArabicDigits(selectedStat.done)} من {toArabicDigits(selectedStat.total)} صفحة (
              {toArabicDigits(selectedStat.pct)}٪)
            </span>
          </div>
          {onOpenPage && (
            <button
              type="button"
              className="btn btn-ghost sm"
              onClick={() => onOpenPage(selectedStat.range.startPage)}
            >
              تصفّح في المصحف
            </button>
          )}
        </div>
      )}
    </section>
  );
}
