import { useMemo, useState } from 'react';
import { dayKey, pageRangeLabel, toArabicDigits, type Wird } from '../lib/store';
import { IconCheck, IconChevronLeft, IconChevronRight } from './Icons';

interface Props {
  completedDays: Set<string>;
  wirdsByDayMap: Map<string, Wird[]>;
  onReviewWird?: (w: Wird) => void;
}

const WEEKDAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

export default function CalendarView({ completedDays, wirdsByDayMap, onReviewWird }: Props) {
  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const lead = (first.getDay() + 1) % 7;
    const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const arr: (number | null)[] = [];
    for (let i = 0; i < lead; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(d);
    return arr;
  }, [cursor]);

  const monthDoneCount = useMemo(() => {
    let count = 0;
    for (const d of cells) {
      if (d === null) continue;
      if (completedDays.has(dayKey(new Date(cursor.y, cursor.m, d)))) count++;
    }
    return count;
  }, [cells, completedDays, cursor]);

  const monthName = new Date(cursor.y, cursor.m, 1).toLocaleDateString('ar', {
    month: 'long',
    year: 'numeric',
  });
  const todayKey = dayKey(today);

  const move = (delta: number) => {
    setSelectedDay(null);
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const selectedWirds = selectedDay ? wirdsByDayMap.get(selectedDay) ?? [] : [];

  return (
    <section className="card cal-card">
      <div className="cal-head">
        <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="الشهر السابق">
          <IconChevronRight size={18} />
        </button>
        <div className="cal-title">
          <strong>{monthName}</strong>
          <span className="badge-soft">{toArabicDigits(monthDoneCount)} يوم إنجاز</span>
        </div>
        <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="الشهر التالي">
          <IconChevronLeft size={18} />
        </button>
      </div>

      <div className="cal-grid weekdays">
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-wd">
            {w}
          </span>
        ))}
      </div>

      <div className="cal-grid">
        {cells.map((d, i) => {
          if (d === null) return <span key={i} className="cal-cell empty" />;
          const key = dayKey(new Date(cursor.y, cursor.m, d));
          const done = completedDays.has(key);
          const isToday = key === todayKey;
          const isSelected = key === selectedDay;
          return (
            <button
              key={i}
              type="button"
              className={`cal-cell${done ? ' done' : ''}${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}`}
              onClick={() => setSelectedDay(isSelected ? null : key)}
            >
              <span>{toArabicDigits(d)}</span>
              {done && (
                <span className="cal-check" aria-hidden="true">
                  <IconCheck size={11} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selectedDay && (
        <div className="cal-day-detail">
          {selectedWirds.length === 0 ? (
            <p className="hint small">لا توجد أوراد مكتملة في هذا اليوم.</p>
          ) : (
            <div className="cal-day-list">
              {selectedWirds.map((w) => (
                <div key={w.id} className="cal-day-row">
                  <span>{pageRangeLabel(w.pages)}</span>
                  {onReviewWird && (
                    <button type="button" className="btn btn-ghost sm" onClick={() => onReviewWird(w)}>
                      مراجعة
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
