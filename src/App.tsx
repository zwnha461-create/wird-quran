import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import ProgressRing from './components/ProgressRing';
import Reader from './components/Reader';
import CalendarView from './components/CalendarView';
import FavoritesView from './components/FavoritesView';
import SettingsView from './components/SettingsView';
import QiyamView from './components/QiyamView';
import JuzMap from './components/JuzMap';
import HistoryView from './components/HistoryView';
import {
  BrandEmblem,
  IconAward,
  IconBookOpen,
  IconClock,
  IconFlame,
  IconHistory,
  IconHome,
  IconMoon,
  IconSettings,
  IconShuffle,
  IconSparkles,
  IconStar,
  IconSun,
  IconUndo,
} from './components/Icons';
import {
  TOTAL_PAGES,
  STORAGE_KEY,
  loadState,
  saveState,
  saveQiyamPosition,
  uid,
  dayKey,
  pendingWird,
  drawPages,
  computeStreak,
  completedDaySet,
  wirdsByDay,
  totalReadingMinutes,
  pageRangeLabel,
  toArabicDigits,
  formatDateAr,
  type AppState,
  type QiyamPosition,
  type ReadingMode,
  type ThemeName,
  type Wird,
} from './lib/store';
import { fetchChapters, chapterName, type ApiVerse } from './lib/api';

type Tab = 'home' | 'qiyam' | 'history' | 'favorites' | 'settings';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [tab, setTab] = useState<Tab>('home');
  const [reading, setReading] = useState<{ wird: Wird; review: boolean } | null>(null);
  const [qiyamJumpPage, setQiyamJumpPage] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [wideScreen, setWideScreen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth >= 900
  );

  useEffect(() => saveState(state), [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    document.documentElement.style.setProperty('--font-scale', String(state.settings.fontScale));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const colors: Record<ThemeName, string> = {
        light: '#0f5132',
        sepia: '#8c6919',
        dark: '#121715',
        oled: '#060807',
      };
      metaTheme.setAttribute('content', colors[state.settings.theme]);
    }
  }, [state.settings.theme, state.settings.fontScale]);

  useEffect(() => {
    const onResize = () => setWideScreen(window.innerWidth >= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const readCount = state.readPages.length;
  const pending = pendingWird(state);
  const streak = useMemo(() => computeStreak(state), [state]);
  const completedDays = useMemo(() => completedDaySet(state), [state]);
  const dayWirdsMap = useMemo(() => wirdsByDay(state), [state]);
  const totalMins = useMemo(() => totalReadingMinutes(state), [state]);
  const remaining = TOTAL_PAGES - readCount;
  const perDay = state.settings.pagesPerWird;
  const daysLeft = remaining > 0 ? Math.ceil(remaining / perDay) : 0;
  const etaDate = useMemo(() => {
    if (daysLeft === 0) return null;
    const d = new Date();
    d.setDate(d.getDate() + daysLeft);
    return d.toLocaleDateString('ar', { day: 'numeric', month: 'long', year: 'numeric' });
  }, [daysLeft]);

  const readingMode: ReadingMode = state.settings.readingMode ?? (wideScreen ? 'ipad' : 'phone');

  const updateSettings = useCallback(
    (patch: Partial<AppState['settings']>) =>
      setState((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
    []
  );

  const trackMinute = useCallback(() => {
    const today = dayKey(new Date());
    setState((s) => ({
      ...s,
      dailyMinutes: {
        ...s.dailyMinutes,
        [today]: (s.dailyMinutes[today] ?? 0) + 1,
      },
    }));
  }, []);

  const quickToggleDark = () => {
    const isDark = state.settings.theme === 'dark' || state.settings.theme === 'oled';
    updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

  // ── عمليات الورد ──────────────────────────────────────────────────────────
  const drawNewWird = () => {
    setState((s) => {
      if (pendingWird(s)) return s;
      const pages = drawPages(s, s.settings.pagesPerWird);
      if (pages.length === 0) return s;
      const wird: Wird = { id: uid(), pages, drawnAt: new Date().toISOString(), completedAt: null };
      return { ...s, wirds: [wird, ...s.wirds] };
    });
  };

  const completeWird = (wirdId: string) => {
    setState((s) => {
      const w = s.wirds.find((x) => x.id === wirdId);
      if (!w || w.completedAt) return s;
      const read = new Set(s.readPages);
      for (const p of w.pages) read.add(p);
      const finished = read.size >= TOTAL_PAGES;
      const nextBase: AppState = {
        ...s,
        readPages: [...read].sort((a, b) => a - b),
        wirds: s.wirds.map((x) => (x.id === wirdId ? { ...x, completedAt: new Date().toISOString() } : x)),
      };
      const nextStreak = computeStreak(nextBase);
      const next: AppState = {
        ...nextBase,
        bestStreak: Math.max(s.bestStreak, nextStreak),
      };
      if (finished) {
        setTimeout(() => setCelebrate(true), 60);
        return { ...next, readPages: [], khatmaCount: s.khatmaCount + 1 };
      }
      return next;
    });
    setReading(null);
    notify('تقبّل الله — تم تسجيل إتمام الورد بنجاح');
  };

  const undoLastCompletion = () => {
    setState((s) => {
      const completed = s.wirds.filter((w) => w.completedAt);
      if (completed.length === 0) return s;
      const last = completed.reduce((a, b) => ((a.completedAt ?? '') > (b.completedAt ?? '') ? a : b));
      const read = new Set(s.readPages);
      for (const p of last.pages) read.delete(p);
      return {
        ...s,
        readPages: [...read].sort((a, b) => a - b),
        wirds: s.wirds.map((w) => (w.id === last.id ? { ...w, completedAt: null } : w)),
      };
    });
    notify('تم التراجع عن آخر إتمام');
  };

  const replacePending = () => {
    setState((s) => {
      const p = pendingWird(s);
      if (!p) return s;
      const temp: AppState = { ...s, readPages: [...s.readPages, ...p.pages] };
      const pages = drawPages(temp, p.pages.length, 'random');
      const replacement = pages.length > 0 ? pages : drawPages(s, p.pages.length, 'random');
      if (replacement.length === 0) return s;
      const updated = { ...p, pages: replacement, drawnAt: new Date().toISOString() };
      setReading((r) => (r && r.wird.id === p.id ? { ...r, wird: updated } : r));
      return {
        ...s,
        wirds: s.wirds.map((w) => (w.id === p.id ? updated : w)),
      };
    });
    notify('تم اختيار صفحات بديلة للورد');
  };

  const extendInfo = useMemo(() => {
    if (!pending) return { can: false, reason: null as string | null, next: null as number | null };
    const last = Math.max(...pending.pages);
    const next = last + 1;
    if (next > TOTAL_PAGES) return { can: false, reason: 'وصلت إلى آخر صفحة في المصحف (٦٠٤).', next };
    const usedElsewhere =
      state.readPages.includes(next) ||
      state.wirds.some((w) => w.id !== pending.id && w.pages.includes(next));
    if (usedElsewhere) {
      return {
        can: false,
        reason: `الصفحة التالية (${toArabicDigits(next)}) سبق أن ظهرت في ورد آخر — لا يمكن ضمّها حتى لا تُحتسب مرتين.`,
        next,
      };
    }
    return { can: true, reason: null, next };
  }, [pending, state.readPages, state.wirds]);

  const extendWird = () => {
    if (!pending || !extendInfo.can || extendInfo.next == null) return;
    const nextPage = extendInfo.next;
    setState((s) => ({
      ...s,
      wirds: s.wirds.map((w) => (w.id === pending.id ? { ...w, pages: [...w.pages, nextPage] } : w)),
    }));
    setReading((r) =>
      r && r.wird.id === pending.id ? { ...r, wird: { ...r.wird, pages: [...r.wird.pages, nextPage] } } : r
    );
  };

  const deleteWird = (wirdId: string) => {
    setState((s) => {
      const w = s.wirds.find((x) => x.id === wirdId);
      if (!w) return s;
      let readPages = s.readPages;
      if (w.completedAt) {
        const read = new Set(s.readPages);
        for (const p of w.pages) read.delete(p);
        readPages = [...read].sort((a, b) => a - b);
      }
      return { ...s, readPages, wirds: s.wirds.filter((x) => x.id !== wirdId) };
    });
    setReading(null);
    notify('تم حذف الورد');
  };

  // ── المفضلة ───────────────────────────────────────────────────────────────
  const toggleFavorite = async (page: number, verse: ApiVerse) => {
    const exists = state.favorites.find((f) => f.verseKey === verse.verse_key);
    if (exists) {
      setState((s) => ({ ...s, favorites: s.favorites.filter((f) => f.id !== exists.id) }));
      notify('أُزيلت الآية من المفضلة');
      return;
    }
    let name = '';
    try {
      const chapters = await fetchChapters();
      name = chapterName(chapters, verse.chapter_id);
    } catch {
      name = '';
    }
    setState((s) => ({
      ...s,
      favorites: [
        {
          id: uid(),
          page,
          verseKey: verse.verse_key,
          surahName: name,
          ayahNumber: verse.verse_number,
          ayahText: verse.text_uthmani,
          note: '',
          createdAt: new Date().toISOString(),
        },
        ...s.favorites,
      ],
    }));
    notify('حُفظت الآية في مفكرة التدبّر والمفضلة');
  };

  const handleImport = (importedState: AppState, qiyam: QiyamPosition | null) => {
    setState(importedState);
    if (qiyam) saveQiyamPosition(qiyam);
  };

  const hasCompleted = state.wirds.some((w) => w.completedAt);
  const isDarkTheme = state.settings.theme === 'dark' || state.settings.theme === 'oled';

  // وضع القراءة المستقل
  if (reading) {
    return (
      <div className="app reader-shell">
        <Reader
          wird={reading.wird}
          reviewMode={reading.review}
          readingMode={readingMode}
          theme={state.settings.theme}
          reciterId={state.settings.reciterId}
          onReciter={(id) => updateSettings({ reciterId: id })}
          onToggleMode={() => updateSettings({ readingMode: readingMode === 'ipad' ? 'phone' : 'ipad' })}
          onTheme={(t: ThemeName) => updateSettings({ theme: t })}
          onFont={(delta) =>
            updateSettings({
              fontScale: Math.min(1.6, Math.max(0.8, +(state.settings.fontScale + delta).toFixed(2))),
            })
          }
          onBack={() => setReading(null)}
          onComplete={!reading.review ? () => completeWird(reading.wird.id) : null}
          onReplace={!reading.review ? replacePending : null}
          onDelete={() => deleteWird(reading.wird.id)}
          onExtend={!reading.review ? extendWird : null}
          canExtend={extendInfo.can}
          extendBlockReason={extendInfo.reason}
          onFavorite={toggleFavorite}
          isFavorite={(key) => state.favorites.some((f) => f.verseKey === key)}
          onTrackMinute={trackMinute}
          onNotify={notify}
        />
        {toast && <div className="copy-toast">{toast}</div>}
      </div>
    );
  }

  const navItems: { id: Tab; label: string; icon: ReactNode; badge?: number }[] = [
    { id: 'home', label: 'اليوم', icon: <IconHome size={19} /> },
    { id: 'qiyam', label: 'المصحف', icon: <IconBookOpen size={19} /> },
    { id: 'history', label: 'السجل', icon: <IconHistory size={19} /> },
    {
      id: 'favorites',
      label: 'المفضلة',
      icon: <IconStar size={19} />,
      badge: state.favorites.length > 0 ? state.favorites.length : undefined,
    },
    { id: 'settings', label: 'الإعدادات', icon: <IconSettings size={19} /> },
  ];

  return (
    <div className="app-wrapper">
      <header className="topbar glass">
        <div className="topbar-inner">
          <div className="brand" onClick={() => setTab('home')} role="button" tabIndex={0}>
            <BrandEmblem size={36} />
            <div className="brand-text">
              <h1>ورد القرآن</h1>
              <span>مصحف المدينة • {toArabicDigits(TOTAL_PAGES)} صفحة</span>
            </div>
          </div>

          <nav className="desktop-nav" aria-label="التنقل الرئيسي">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'nav-pill active' : 'nav-pill'}
                onClick={() => setTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && <span className="nav-badge">{toArabicDigits(item.badge)}</span>}
              </button>
            ))}
          </nav>

          <div className="topbar-actions">
            {streak > 0 && (
              <span className="streak-pill" title="سلسلة الأيام المتتالية">
                <IconFlame size={15} /> {toArabicDigits(streak)}
              </span>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={quickToggleDark}
              aria-label={isDarkTheme ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
              title={isDarkTheme ? 'الوضع النهاري' : 'الوضع الليلي'}
            >
              {isDarkTheme ? <IconSun size={18} /> : <IconMoon size={18} />}
            </button>
          </div>
        </div>
      </header>

      <div className="app">
        {celebrate && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card celebration-card">
              <div className="celebration-badge">
                <IconAward size={36} />
              </div>
              <h2>تقبّل الله — أتممت الختمة!</h2>
              <p>
                أكملت قراءة المصحف كاملًا ({toArabicDigits(TOTAL_PAGES)} صفحة).
                {state.khatmaCount > 0 && <> هذه ختمتك رقم {toArabicDigits(state.khatmaCount)} المسجّلة.</>}
              </p>
              <p className="hint small">
                بدأت الآن دورة جديدة من الصفر مع الاحتفاظ بسجلك ومفضلتك — صفحاتك جاهزة لوَرد جديد.
              </p>
              <button type="button" className="btn btn-primary big full" onClick={() => setCelebrate(false)}>
                الحمد لله
              </button>
            </div>
          </div>
        )}

        {tab === 'home' && (
          <main className="content">
            <section className="card hero-card">
              <div className="hero-layout">
                <ProgressRing read={readCount} total={TOTAL_PAGES} />
                <div className="hero-side">
                  <div className="hero-eyebrow">
                    <IconSparkles size={15} />
                    <span>{state.settings.wirdMode === 'sequential' ? 'ختمة متسلسلة' : 'ورد ذكي بلا تكرار'}</span>
                  </div>
                  <h2 className="hero-title">
                    {remaining === 0
                      ? 'ختمت المصحف كاملًا!'
                      : pending
                        ? 'وردك جاهز للقراءة الآن'
                        : 'ابدأ وردك القرآني اليوم'}
                  </h2>
                  {remaining > 0 && etaDate && (
                    <p className="hint">
                      بمعدل {toArabicDigits(perDay)} صفحات يوميًا تنهي الختمة خلال{' '}
                      <strong>{toArabicDigits(daysLeft)} يومًا</strong> — بحلول <strong>{etaDate}</strong> بإذن الله.
                    </p>
                  )}

                  <div className="hero-cta">
                    {pending ? (
                      <div className="cta-group">
                        <button
                          type="button"
                          className="btn btn-primary big"
                          onClick={() => setReading({ wird: pending, review: false })}
                        >
                          <IconBookOpen size={19} /> متابعة القراءة ({pageRangeLabel(pending.pages)})
                        </button>
                        <button type="button" className="btn btn-ghost" onClick={replacePending}>
                          <IconShuffle size={16} /> صفحات أخرى
                        </button>
                      </div>
                    ) : remaining > 0 ? (
                      <button type="button" className="btn btn-primary big" onClick={drawNewWird}>
                        <IconSparkles size={19} /> سحب ورد جديد ({toArabicDigits(perDay)} صفحات)
                      </button>
                    ) : (
                      <p className="hint">أتممت جميع الصفحات — يمكنك بدء دورة جديدة من الإعدادات.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="stats-row">
                <div className="stat-box">
                  <span className="stat-icon gold">
                    <IconFlame size={17} />
                  </span>
                  <strong>{toArabicDigits(streak)}</strong>
                  <span>أيام متتالية</span>
                </div>
                <div className="stat-box">
                  <span className="stat-icon">
                    <IconBookOpen size={17} />
                  </span>
                  <strong>{toArabicDigits(remaining)}</strong>
                  <span>صفحة متبقية</span>
                </div>
                <div className="stat-box">
                  <span className="stat-icon gold">
                    <IconAward size={17} />
                  </span>
                  <strong>{toArabicDigits(state.khatmaCount)}</strong>
                  <span>ختمات مكتملة</span>
                </div>
                <div className="stat-box">
                  <span className="stat-icon">
                    <IconClock size={17} />
                  </span>
                  <strong>{toArabicDigits(totalMins)}</strong>
                  <span>دقيقة تلاوة</span>
                </div>
              </div>

              {pending && (
                <div className="pending-strip">
                  <span>
                    الورد المعلّق: <strong>{pageRangeLabel(pending.pages)}</strong> — سُحب بتاريخ{' '}
                    {formatDateAr(pending.drawnAt)}
                  </span>
                </div>
              )}

              {hasCompleted && (
                <div className="undo-row">
                  <button type="button" className="btn btn-ghost sm" onClick={undoLastCompletion}>
                    <IconUndo size={15} /> تراجع عن آخر إتمام
                  </button>
                </div>
              )}
            </section>

            <JuzMap
              readPages={state.readPages}
              onOpenPage={(p) => {
                setQiyamJumpPage(p);
                setTab('qiyam');
              }}
            />

            <CalendarView
              completedDays={completedDays}
              wirdsByDayMap={dayWirdsMap}
              onReviewWird={(w) => setReading({ wird: w, review: true })}
            />

            <p className="hint small footnote">
              تنبيه الصوت: نطق الكلمات المفردة من مقاطع Quran.com التعليمية، أما تلاوة الآيات كاملة فبصوت القارئ الذي
              تختاره (الافتراضي: الشيخ علي جابر).
            </p>
          </main>
        )}

        {tab === 'qiyam' && (
          <main className="content">
            <QiyamView
              readingMode={readingMode}
              reciterId={state.settings.reciterId}
              onReciter={(id) => updateSettings({ reciterId: id })}
              initialPage={qiyamJumpPage}
              onClearInitialPage={() => setQiyamJumpPage(null)}
              onFavorite={toggleFavorite}
              isFavorite={(key) => state.favorites.some((f) => f.verseKey === key)}
              onTrackMinute={trackMinute}
              onNotify={notify}
            />
          </main>
        )}

        {tab === 'history' && (
          <main className="content">
            <HistoryView
              state={state}
              streak={streak}
              onOpenWird={(w, review) => setReading({ wird: w, review })}
              onDeleteWird={deleteWird}
            />
          </main>
        )}

        {tab === 'favorites' && (
          <main className="content">
            <FavoritesView
              favorites={state.favorites}
              reciterId={state.settings.reciterId}
              onUpdateNote={(id, note) =>
                setState((s) => ({ ...s, favorites: s.favorites.map((f) => (f.id === id ? { ...f, note } : f)) }))
              }
              onRemove={(id) => {
                setState((s) => ({ ...s, favorites: s.favorites.filter((f) => f.id !== id) }));
                notify('تمت الإزالة من المفضلة');
              }}
              onOpenPage={(page) => {
                const w: Wird = { id: `fav-${page}`, pages: [page], drawnAt: new Date().toISOString(), completedAt: null };
                setReading({ wird: w, review: true });
              }}
              onNotify={notify}
            />
          </main>
        )}

        {tab === 'settings' && (
          <main className="content">
            {!confirmReset ? (
              <SettingsView
                state={state}
                onChange={updateSettings}
                onImport={handleImport}
                onResetAll={() => setConfirmReset(true)}
                onNotify={notify}
              />
            ) : (
              <div className="card">
                <h3>تصفير كل البيانات؟</h3>
                <p className="hint">
                  سيتم حذف الصفحات المقروءة وكل الأوراد والمفضلة ودقائق القراءة نهائيًا. يُنصح بتصدير نسخة احتياطية
                  أولًا.
                </p>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      localStorage.removeItem(STORAGE_KEY);
                      setState(loadState());
                      setConfirmReset(false);
                      notify('تم تصفير البيانات بنجاح');
                    }}
                  >
                    نعم، صفّر كل شيء
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
                    إلغاء
                  </button>
                </div>
              </div>
            )}
          </main>
        )}
      </div>

      {/* شريط التنقل السفلي للجوال */}
      <nav className="mobile-dock glass" aria-label="التنقل السريع">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'dock-tab active' : 'dock-tab'}
            onClick={() => setTab(item.id)}
          >
            <span className="dock-tab-icon">
              {item.icon}
              {item.badge !== undefined && <span className="dock-dot" />}
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {toast && <div className="copy-toast">{toast}</div>}
    </div>
  );
}
