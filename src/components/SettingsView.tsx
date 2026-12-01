import { useRef } from 'react';
import { KHATMA_PLANS, RECITERS } from '../lib/quranMeta';
import {
  exportBackupJson,
  importBackupJson,
  toArabicDigits,
  type AppState,
  type QiyamPosition,
  type Settings,
  type ThemeName,
} from '../lib/store';
import { IconDownload, IconUpload } from './Icons';

interface Props {
  state: AppState;
  onChange: (patch: Partial<Settings>) => void;
  onImport: (state: AppState, qiyam: QiyamPosition | null) => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
}

const THEMES: { id: ThemeName; label: string; bg: string; accent: string }[] = [
  { id: 'light', label: 'نهاري فاخر', bg: '#faf7f0', accent: '#0f5132' },
  { id: 'sepia', label: 'ورقي كلاسيكي', bg: '#f4ead2', accent: '#8c6919' },
  { id: 'dark', label: 'قيام ليلي', bg: '#151b18', accent: '#4bc68c' },
  { id: 'oled', label: 'أسود خالص', bg: '#070908', accent: '#52d699' },
];

export default function SettingsView({ state, onChange, onImport, onResetAll, onNotify }: Props) {
  const { settings } = state;
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const json = exportBackupJson(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wird-quran-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('تم حفظ النسخة الاحتياطية بنجاح');
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const { state: importedState, qiyam } = importBackupJson(text);
      onImport(importedState, qiyam);
      onNotify('تمت استعادة بياناتك بنجاح');
    } catch {
      onNotify('تعذّرت الاستعادة — تأكد من اختيار ملف نسخة احتياطية صالح.');
    }
  };

  return (
    <div className="content">
      <section className="card settings">
        <h3>خطة الختمة والورد</h3>
        <p className="hint small">اختر وتيرة القراءة المناسبة لك أو خصّص عدد الصفحات بحرية.</p>

        <div className="plan-grid">
          {KHATMA_PLANS.map((plan) => (
            <button
              key={plan.id}
              type="button"
              className={settings.pagesPerWird === plan.pagesPerWird ? 'plan-chip active' : 'plan-chip'}
              onClick={() => onChange({ pagesPerWird: plan.pagesPerWird })}
            >
              <strong>{plan.title}</strong>
              <span>{plan.subtitle}</span>
            </button>
          ))}
        </div>

        <div className="setting-row">
          <div>
            <strong>عدد صفحات الورد</strong>
            <div className="hint small">من صفحة واحدة حتى ٢٠ صفحة (جزء كامل)</div>
          </div>
          <span className="stepper">
            <button
              type="button"
              className="tool-btn"
              disabled={settings.pagesPerWird <= 1}
              onClick={() => onChange({ pagesPerWird: Math.max(1, settings.pagesPerWird - 1) })}
            >
              −
            </button>
            <strong>{toArabicDigits(settings.pagesPerWird)}</strong>
            <button
              type="button"
              className="tool-btn"
              disabled={settings.pagesPerWird >= 20}
              onClick={() => onChange({ pagesPerWird: Math.min(20, settings.pagesPerWird + 1) })}
            >
              +
            </button>
          </span>
        </div>

        <div className="setting-row">
          <div>
            <strong>أسلوب سحب الصفحات</strong>
            <div className="hint small">عشوائي بلا تكرار لتجديد النشاط، أو متسلسل من البداية</div>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={settings.wirdMode === 'random' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => onChange({ wirdMode: 'random' })}
            >
              عشوائي غير مكرر
            </button>
            <button
              type="button"
              className={settings.wirdMode === 'sequential' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => onChange({ wirdMode: 'sequential' })}
            >
              متسلسل
            </button>
          </div>
        </div>
      </section>

      <section className="card settings">
        <h3>المظهر والقراءة والتلاوة</h3>

        <div className="setting-block">
          <strong>السمة اللونية</strong>
          <div className="theme-swatches">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={settings.theme === t.id ? 'theme-swatch active' : 'theme-swatch'}
                onClick={() => onChange({ theme: t.id })}
              >
                <span className="swatch-preview" style={{ background: t.bg }}>
                  <span className="swatch-dot" style={{ background: t.accent }} />
                </span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="setting-row">
          <div>
            <strong>القارئ الافتراضي</strong>
            <div className="hint small">يُستخدم في تلاوة الآيات والورد ومصحف القيام</div>
          </div>
          <select value={settings.reciterId} onChange={(e) => onChange({ reciterId: e.target.value })}>
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.style})
              </option>
            ))}
          </select>
        </label>

        <label className="setting-row">
          <div>
            <strong>عرض صفحة المصحف</strong>
            <div className="hint small">تلقائي أو تثبيت عرض الجوال / الشاشات الواسعة</div>
          </div>
          <select
            value={settings.readingMode ?? 'auto'}
            onChange={(e) =>
              onChange({ readingMode: e.target.value === 'auto' ? null : (e.target.value as 'phone' | 'ipad') })
            }
          >
            <option value="auto">تلقائي حسب الشاشة</option>
            <option value="phone">جوال (ضيّق مريح)</option>
            <option value="ipad">آيباد / سطح مكتب (واسع)</option>
          </select>
        </label>

        <div className="setting-row">
          <div>
            <strong>حجم خط المصحف</strong>
            <div className="hint small">يُطبّق مباشرة على صفحات القراءة</div>
          </div>
          <span className="stepper">
            <button
              type="button"
              className="tool-btn"
              onClick={() => onChange({ fontScale: Math.max(0.8, +(settings.fontScale - 0.1).toFixed(2)) })}
            >
              أ−
            </button>
            <strong>{toArabicDigits(Math.round(settings.fontScale * 100))}٪</strong>
            <button
              type="button"
              className="tool-btn"
              onClick={() => onChange({ fontScale: Math.min(1.6, +(settings.fontScale + 0.1).toFixed(2)) })}
            >
              أ+
            </button>
          </span>
        </div>

        <div className="font-preview-box">
          بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ﴿١﴾
        </div>
      </section>

      <section className="card settings">
        <h3>النسخ الاحتياطي والبيانات</h3>
        <p className="hint small">
          كل بياناتك محفوظة محليًا على جهازك بخصوصية تامة — يمكنك تصدير نسخة احتياطية لنقل تقدّمك إلى جهاز آخر.
        </p>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={handleExport}>
            <IconDownload size={16} /> تصدير نسخة احتياطية (JSON)
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
            <IconUpload size={16} /> استعادة من ملف
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="setting-row danger-zone">
          <div>
            <strong>تصفير كل البيانات</strong>
            <div className="hint small">حذف الصفحات المقروءة والسجل والمفضلة نهائيًا</div>
          </div>
          <button type="button" className="btn btn-danger sm" onClick={onResetAll}>
            تصفير البيانات
          </button>
        </div>
      </section>
    </div>
  );
}
