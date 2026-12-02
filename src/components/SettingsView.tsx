import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../config/brand';
import { downloadPageRangeOffline } from '../lib/api';
import { idbClearAll, idbCountCachedPages } from '../lib/offlineDb';
import { JUZ_RANGES, KHATMA_PLANS, RECITERS } from '../lib/quranMeta';
import {
  TOTAL_PAGES,
  exportBackupJson,
  importBackupJson,
  toArabicDigits,
  type AccentName,
  type AppState,
  type LineHeightMode,
  type MushafFont,
  type QiyamPosition,
  type Settings,
  type ThemeName,
} from '../lib/store';
import { IconDownload, IconUpload, IconWifiOff } from './Icons';

interface Props {
  state: AppState;
  onChange: (patch: Partial<Settings>) => void;
  onImport: (state: AppState, qiyam: QiyamPosition | null) => void;
  onResetAll: () => void;
  onNotify: (msg: string) => void;
}

const THEMES: { id: ThemeName; label: string; bg: string; accent: string }[] = [
  { id: 'light', label: 'حرير أندلسي', bg: '#f7f5f0', accent: '#16365c' },
  { id: 'sepia', label: 'مخطوطة قرطبة', bg: '#efe7d8', accent: '#8a611c' },
  { id: 'dark', label: 'ليلة الياقوت', bg: '#0c131f', accent: '#5b9bf0' },
  { id: 'oled', label: 'قيام صامت OLED', bg: '#05070b', accent: '#6ba8ff' },
];

const ACCENTS: { id: AccentName; label: string; color: string }[] = [
  { id: 'sapphire', label: 'ياقوت ملكي', color: '#16365c' },
  { id: 'emerald', label: 'زمرد المدينة', color: '#0f5132' },
  { id: 'amber', label: 'عنبر ذهبي', color: '#9a6d16' },
  { id: 'plum', label: 'عقيق أرجواني', color: '#6b2149' },
];

export default function SettingsView({ state, onChange, onImport, onResetAll, onNotify }: Props) {
  const { settings } = state;
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [cachedCount, setCachedCount] = useState(0);
  const [offlineJuz, setOfflineJuz] = useState(30);
  const [downloading, setDownloading] = useState<{ done: number; total: number } | null>(null);

  const refreshCached = () => {
    void idbCountCachedPages().then(setCachedCount);
  };

  useEffect(() => {
    refreshCached();
  }, []);

  const handleDownloadJuz = async () => {
    const range = JUZ_RANGES.find((r) => r.juz === offlineJuz);
    if (!range || downloading) return;
    setDownloading({ done: 0, total: range.endPage - range.startPage + 1 });
    await downloadPageRangeOffline(range.startPage, range.endPage, (done, total) => {
      setDownloading({ done, total });
    });
    setDownloading(null);
    refreshCached();
    onNotify(`تم حفظ الجزء ${toArabicDigits(range.juz)} للقراءة بدون إنترنت`);
  };

  const handleClearOffline = async () => {
    await idbClearAll();
    refreshCached();
    onNotify('تم تفريغ ذاكرة الصفحات المحفوظة');
  };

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
        <h3>المظهر والخطوط والتلاوة</h3>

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

        <div className="setting-block">
          <strong>لون الهوية والتمييز</strong>
          <div className="accent-swatches">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={settings.accent === a.id ? 'accent-pill active' : 'accent-pill'}
                onClick={() => onChange({ accent: a.id })}
              >
                <span className="swatch-dot" style={{ background: a.color }} />
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="setting-row">
          <div>
            <strong>القارئ الافتراضي ({toArabicDigits(RECITERS.length)} قارئًا)</strong>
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

        <div className="setting-row">
          <div>
            <strong>خط المصحف</strong>
            <div className="hint small">اختر بين الخط العثماني الكلاسيكي أو شهرزاد الواضح</div>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={settings.mushafFont === 'amiri' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => onChange({ mushafFont: 'amiri' as MushafFont })}
            >
              Amiri Quran
            </button>
            <button
              type="button"
              className={settings.mushafFont === 'scheherazade' ? 'seg-btn active' : 'seg-btn'}
              onClick={() => onChange({ mushafFont: 'scheherazade' as MushafFont })}
            >
              Scheherazade
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>تباعد الأسطر</strong>
            <div className="hint small">اضبط المسافة بين السطور لراحة العين</div>
          </div>
          <div className="segmented">
            {(
              [
                { id: 'compact', label: 'مضغوط' },
                { id: 'normal', label: 'متوازن' },
                { id: 'relaxed', label: 'واسع' },
              ] as { id: LineHeightMode; label: string }[]
            ).map((lh) => (
              <button
                key={lh.id}
                type="button"
                className={settings.lineHeight === lh.id ? 'seg-btn active' : 'seg-btn'}
                onClick={() => onChange({ lineHeight: lh.id })}
              >
                {lh.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <strong>عرض صفحتين متقابلتين (آيباد وكمبيوتر)</strong>
            <div className="hint small">يعرض صفحتين كالمصحف الورقي المفتوح على الشاشات الواسعة</div>
          </div>
          <button
            type="button"
            className={settings.spreadView ? 'btn btn-primary sm' : 'btn btn-ghost sm'}
            onClick={() => onChange({ spreadView: !settings.spreadView })}
          >
            {settings.spreadView ? 'مفعّل' : 'صفحة واحدة'}
          </button>
        </div>

        <div className="setting-row">
          <div>
            <strong>تلوين أحكام التجويد افتراضيًا</strong>
            <div className="hint small">يُلوّن الغنة والإخفاء والقلقلة والمدود بألوان مريحة للعين</div>
          </div>
          <button
            type="button"
            className={settings.tajweed ? 'btn btn-primary sm' : 'btn btn-ghost sm'}
            onClick={() => onChange({ tajweed: !settings.tajweed })}
          >
            {settings.tajweed ? 'مفعّل' : 'متوقف'}
          </button>
        </div>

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

        <div className="font-preview-box">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ﴿١﴾</div>
      </section>

      <section className="card settings">
        <div className="section-head">
          <div className="title-with-icon">
            <span className="pill-icon">
              <IconWifiOff size={18} />
            </span>
            <div>
              <h3>القراءة بدون إنترنت (Offline)</h3>
              <p className="hint small">
                المحفوظ حاليًا على جهازك: <strong>{toArabicDigits(cachedCount)}</strong> من{' '}
                {toArabicDigits(TOTAL_PAGES)} صفحة (يُحفظ كل ما تقرؤه تلقائيًا أيضًا).
              </p>
            </div>
          </div>
        </div>

        <div className="qiyam-row">
          <label className="grow">
            اختر جزءًا لتحميله وحفظه بدون إنترنت
            <select value={offlineJuz} onChange={(e) => setOfflineJuz(Number(e.target.value))}>
              {JUZ_RANGES.map((r) => (
                <option key={r.juz} value={r.juz}>
                  الجزء {toArabicDigits(r.juz)} — {r.name} ({toArabicDigits(r.endPage - r.startPage + 1)} صفحة)
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!!downloading}
            onClick={() => void handleDownloadJuz()}
          >
            <IconDownload size={16} />
            {downloading
              ? `جارٍ الحفظ (${toArabicDigits(downloading.done)}/${toArabicDigits(downloading.total)})…`
              : 'تحميل الجزء أوفلاين'}
          </button>
        </div>

        {cachedCount > 0 && (
          <div className="row">
            <button type="button" className="btn btn-ghost sm" onClick={() => void handleClearOffline()}>
              تفريغ ذاكرة الأوفلاين
            </button>
          </div>
        )}
      </section>

      <section className="card settings">
        <h3>النسخ الاحتياطي والبيانات</h3>
        <p className="hint small">
          كل بياناتك محفوظة محليًا بخصوصية تامة — يمكنك تصدير نسخة احتياطية لنقل تقدّمك إلى جهاز آخر.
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

        <p className="hint small" style={{ textAlign: 'center', marginTop: 12 }}>
          {BRAND.name} — الإصدار {toArabicDigits(BRAND.version)}
        </p>
      </section>
    </div>
  );
}
