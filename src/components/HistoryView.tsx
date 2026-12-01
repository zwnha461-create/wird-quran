import { useMemo, useState } from 'react';
import {
  formatDateAr,
  pageRangeLabel,
  toArabicDigits,
  totalReadingMinutes,
  type AppState,
  type Wird,
} from '../lib/store';
import { IconAward, IconClock, IconFlame, IconHistory, IconTrash } from './Icons';

interface Props {
  state: AppState;
  streak: number;
  onOpenWird: (w: Wird, review: boolean) => void;
  onDeleteWird: (id: string) => void;
}

export default function HistoryView({ state, streak, onOpenWird, onDeleteWird }: Props) {
  const [filter, setFilter] = useState<'all' | 'completed' | 'pending'>('all');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const totalMins = useMemo(() => totalReadingMinutes(state), [state]);
  const completedCount = useMemo(() => state.wirds.filter((w) => w.completedAt).length, [state.wirds]);

  const filtered = useMemo(() => {
    if (filter === 'completed') return state.wirds.filter((w) => w.completedAt);
    if (filter === 'pending') return state.wirds.filter((w) => !w.completedAt);
    return state.wirds;
  }, [state.wirds, filter]);

  return (
    <div className="content">
      <section className="analytics-strip">
        <div className="metric-card">
          <span className="metric-icon">
            <IconHistory size={18} />
          </span>
          <strong>{toArabicDigits(completedCount)}</strong>
          <span>أوراد مكتملة</span>
        </div>
        <div className="metric-card">
          <span className="metric-icon gold">
            <IconFlame size={18} />
          </span>
          <strong>{toArabicDigits(Math.max(streak, state.bestStreak))}</strong>
          <span>أطول سلسلة أيام</span>
        </div>
        <div className="metric-card">
          <span className="metric-icon">
            <IconClock size={18} />
          </span>
          <strong>{toArabicDigits(totalMins)}</strong>
          <span>دقيقة تلاوة</span>
        </div>
        <div className="metric-card">
          <span className="metric-icon gold">
            <IconAward size={18} />
          </span>
          <strong>{toArabicDigits(state.khatmaCount)}</strong>
          <span>ختمات منجزة</span>
        </div>
      </section>

      <div className="style-pills">
        <button type="button" className={filter === 'all' ? 'pill active' : 'pill'} onClick={() => setFilter('all')}>
          الكل ({toArabicDigits(state.wirds.length)})
        </button>
        <button
          type="button"
          className={filter === 'completed' ? 'pill active' : 'pill'}
          onClick={() => setFilter('completed')}
        >
          المكتملة ({toArabicDigits(completedCount)})
        </button>
        <button
          type="button"
          className={filter === 'pending' ? 'pill active' : 'pill'}
          onClick={() => setFilter('pending')}
        >
          بانتظار الإتمام ({toArabicDigits(state.wirds.length - completedCount)})
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <IconHistory size={30} />
          </div>
          <h3>لا توجد أوراد في هذا العرض</h3>
          <p className="hint">اسحب وردك الجديد من الصفحة الرئيسية لتبدأ تسجيل إنجازاتك هنا.</p>
        </div>
      ) : (
        filtered.map((w) => (
          <div key={w.id} className="card history-item">
            <div className="history-info">
              <div className="history-title-row">
                <strong>{pageRangeLabel(w.pages)}</strong>
                <span className={w.completedAt ? 'status-chip done' : 'status-chip pending'}>
                  {w.completedAt ? 'مكتمل' : 'معلّق'}
                </span>
                <span className="badge-soft">{toArabicDigits(w.pages.length)} صفحات</span>
              </div>
              <div className="hint small">
                {w.completedAt
                  ? `أُتمّ بتاريخ ${formatDateAr(w.completedAt)}`
                  : `سُحب بتاريخ ${formatDateAr(w.drawnAt)}`}
              </div>
            </div>

            <div className="row">
              <button type="button" className="btn btn-ghost sm" onClick={() => onOpenWird(w, !!w.completedAt)}>
                {w.completedAt ? 'مراجعة' : 'متابعة القراءة'}
              </button>
              {confirmId === w.id ? (
                <>
                  <button
                    type="button"
                    className="btn btn-danger sm"
                    onClick={() => {
                      setConfirmId(null);
                      onDeleteWird(w.id);
                    }}
                  >
                    تأكيد الحذف
                  </button>
                  <button type="button" className="btn btn-ghost sm" onClick={() => setConfirmId(null)}>
                    إلغاء
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost sm danger"
                  onClick={() => setConfirmId(w.id)}
                  aria-label="حذف الورد"
                >
                  <IconTrash size={15} />
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
