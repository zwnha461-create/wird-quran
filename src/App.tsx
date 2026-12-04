import { Suspense, lazy, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BRAND } from './config/brand';
import ProgressRing from './components/ProgressRing';
import CalendarView from './components/CalendarView';
import JuzMap from './components/JuzMap';
import type { ShareableAyah } from './components/AyahCardModal';

const Reader = lazy(() => import('./components/Reader'));
const FavoritesView = lazy(() => import('./components/FavoritesView'));
const SettingsView = lazy(() => import('./components/SettingsView'));
const QiyamView = lazy(() => import('./components/QiyamView'));
const HistoryView = lazy(() => import('./components/HistoryView'));
const TasmeeView = lazy(() => import('./components/TasmeeView'));
const TajweedCourseView = lazy(() => import('./components/TajweedCourseView'));
const AyahCardModal = lazy(() => import('./components/AyahCardModal'));

const TabFallback = (
  <div className="card page-status">
    <div className="shimmer-lines">
      <span />
      <span />
      <span />
    </div>
    <p className="hint small">جارٍ التحميل…</p>
  </div>
);

import {
  BrandEmblem,
  IconAward,
  IconBookOpen,
  IconCheck,
  IconChevronRight,
  IconFlame,
  IconGraduation,
  IconHome,
  IconMic,
  IconMoon,
  IconPlay,
  IconSettings,
  IconShare,
  IconShuffle,
  IconSparkles,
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
  hasReadToday,
  wirdsByDay,
  pushRecentPage,
  pageRangeLabel,
  toArabicDigits,
  type AppState,
  type BookmarkSlotId,
  type QiyamPosition,
  type ReadingMode,
  type ThemeName,
  type Wird,
} from './lib/store';
import { fetchChapters, chapterName, type ApiVerse } from './lib/api';
import { ayahAudioUrl, player } from './lib/audio';
import { QUICK_SURAHS, getVerseOfTheDay, type HighlightColor } from './lib/quranMeta';

type Tab = 'home' | 'qiyam' | 'tasmee' | 'tajweed' | 'journey' | 'settings';
type JourneySub = 'progress' | 'juz' | 'tadabbur' | 'history';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [tab, setTab] = useState<Tab>('home');
  const [journeySub, setJourneySub] = useState<JourneySub>('progress');
  const [reading, setReading] = useState<{ wird: Wird; review: boolean } | null>(null);
  const [qiyamJump, setQiyamJump] = useState<{ page: number; verseKey?: string | null } | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [shareDaily, setShareDaily] = useState<ShareableAyah | null>(null);
  const [wideScreen, setWideScreen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth >= 900
  );

  useEffect(() => saveState(state), [state]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = state.settings.theme;
    root.dataset.accent = state.settings.accent;
    root.dataset.font = state.settings.mushafFont;
    root.dataset.lh = state.settings.lineHeight;
    root.style.setProperty('--font-scale', String(state.settings.fontScale));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const colors: Record<ThemeName, string> = {
        light: '#1f4e46',
        sepia: '#7a5628',
        dark: '#111615',
        oled: '#050707',
      };
      metaTheme.setAttribute('content', colors[state.settings.theme]);
    }
  }, [
    state.settings.theme,
    state.settings.accent,
    state.settings.mushafFont,
    state.settings.lineHeight,
    state.settings.fontScale,
  ]);

  useEffect(() => {
    const onResize = () => setWideScreen(window.innerWidth >= 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const notify = useCallback((msg: string) => setToast(msg), []);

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
  const readTodayFlag = useMemo(() => hasReadToday(state), [state]);
  const dailyVerse = useMemo(() => getVerseOfTheDay(), []);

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

  const visitPage = useCallback((page: number) => {
    setState((s) => {
      if (s.recentPages[0] === page) return s;
      return { ...s, recentPages: pushRecentPage(s.recentPages, page) };
    });
  }, []);

  const setHighlight = useCallback(
    (verseKey: string, color: HighlightColor | null) => {
      setState((s) => {
        const next = { ...s.highlights };
        if (color === null) delete next[verseKey];
        else next[verseKey] = color;
        return { ...s, highlights: next };
      });
      notify(color ? 'تم تظليل الآية' : 'تمت إزالة التظليل');
    },
    [notify]
  );

  const setBookmark = useCallback(
    (slot: BookmarkSlotId, page: number, verseKey: string, surahName: string) => {
      setState((s) => ({
        ...s,
        bookmarks: {
          ...s.bookmarks,
          [slot]: { page, verseKey, surahName, updatedAt: new Date().toISOString() },
        },
      }));
      notify('تم حفظ الفاصل المرجعي');
    },
    [notify]
  );

  const clearBookmark = useCallback(
    (slot: BookmarkSlotId) => {
      setState((s) => ({ ...s, bookmarks: { ...s.bookmarks, [slot]: null } }));
      notify('تمت إزالة الفاصل');
    },
    [notify]
  );

  const quickToggleDark = () => {
    const isDark = state.settings.theme === 'dark' || state.settings.theme === 'oled';
    updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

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
      const next: AppState = { ...nextBase, bestStreak: Math.max(s.bestStreak, nextStreak) };
      if (finished) {
        setTimeout(() => setCelebrate(true), 60);
        return { ...next, readPages: [], khatmaCount: s.khatmaCount + 1 };
      }
      return next;
    });
    setReading(null);
    notify('تقبّل الله — تم تسجيل إتمام الورد');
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
      return { ...s, wirds: s.wirds.map((w) => (w.id === p.id ? updated : w)) };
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
        reason: `الصفحة التالية (${toArabicDigits(next)}) ظهرت في ورد آخر مسبقًا.`,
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
    notify('حُفظت الآية في مفكرة التدبّر');
  };

  const handleImport = (importedState: AppState, qiyam: QiyamPosition | null) => {
    setState(importedState);
    if (qiyam) saveQiyamPosition(qiyam);
  };

  const openInQiyam = (page: number, verseKey?: string | null) => {
    setQiyamJump({ page, verseKey: verseKey ?? null });
    setTab('qiyam');
  };

  const hasCompleted = state.wirds.some((w) => w.completedAt);
  const isDarkTheme = state.settings.theme === 'dark' || state.settings.theme === 'oled';

  if (reading) {
    return (
      <div className="app reader-shell">
        <Suspense fallback={TabFallback}>
          <Reader
            wird={reading.wird}
            reviewMode={reading.review}
            readingMode={readingMode}
            spreadView={state.settings.spreadView}
            tajweed={state.settings.tajweed}
            theme={state.settings.theme}
            reciterId={state.settings.reciterId}
            highlights={state.highlights}
            onReciter={(id) => updateSettings({ reciterId: id })}
            onToggleSpread={() => updateSettings({ spreadView: !state.settings.spreadView })}
            onToggleTajweed={() => updateSettings({ tajweed: !state.settings.tajweed })}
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
            onHighlight={setHighlight}
            onSetBookmark={setBookmark}
            onVisitPage={visitPage}
            onTrackMinute={trackMinute}
            onNotify={notify}
          />
        </Suspense>
        {toast && <div className="copy-toast">{toast}</div>}
      </div>
    );
  }

  // ٥ تبويبات رئيسية متوازنة — واضحة ومريحة وبلا ازدحام
  const navItems: { id: Exclude<Tab, 'settings'>; label: string; icon: ReactNode }[] = [
    { id: 'home', label: 'اليوم', icon: <IconHome size={19} /> },
    { id: 'qiyam', label: 'المصحف', icon: <IconBookOpen size={19} /> },
    { id: 'tasmee', label: 'التسميع', icon: <IconMic size={19} /> },
    { id: 'tajweed', label: 'التجويد', icon: <IconGraduation size={19} /> },
    { id: 'journey', label: 'رحلتي', icon: <IconAward size={19} /> },
  ];

  return (
    <div className="app-wrapper">
      <header className="topbar glass">
        <div className="topbar-inner">
          <div className="brand" onClick={() => setTab('home')} role="button" tabIndex={0}>
            <BrandEmblem size={34} />
            <div className="brand-text">
              <h1>{BRAND.name}</h1>
              <span>{BRAND.tagline}</span>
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
              </button>
            ))}
          </nav>

          <div className="topbar-actions">
            {streak > 0 && (
              <span className="streak-pill" title="أيام متتالية">
                <IconFlame size={14} /> {toArabicDigits(streak)}
              </span>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={quickToggleDark}
              aria-label={isDarkTheme ? 'الوضع النهاري' : 'الوضع الليلي'}
            >
              {isDarkTheme ? <IconSun size={17} /> : <IconMoon size={17} />}
            </button>
            <button
              type="button"
              className={tab === 'settings' ? 'icon-btn active' : 'icon-btn'}
              onClick={() => setTab(tab === 'settings' ? 'home' : 'settings')}
              aria-label="الإعدادات"
              title="الإعدادات"
            >
              <IconSettings size={17} />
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
                {state.khatmaCount > 0 && <> هذه ختمتك رقم {toArabicDigits(state.khatmaCount)}.</>}
              </p>
              <button type="button" className="btn btn-primary big full" onClick={() => setCelebrate(false)}>
                الحمد لله
              </button>
            </div>
          </div>
        )}

        {/* ─── تبويب اليوم: هادئ، متّزن، وبلا حشو ─── */}
        {tab === 'home' && (
          <main className="content home-calm">
            <section className="card hero-card">
              <div className="hero-layout">
                <ProgressRing read={readCount} total={TOTAL_PAGES} size={176} />
                <div className="hero-side">
                  <div className="hero-badges-row">
                    <span className={readTodayFlag ? 'daily-dot done' : 'daily-dot'}>
                      {readTodayFlag ? (
                        <>
                          <IconCheck size={13} /> أتممت قراءة اليوم
                        </>
                      ) : (
                        'ورد اليوم بانتظارك'
                      )}
                    </span>
                  </div>

                  <h2 className="hero-title">
                    {remaining === 0
                      ? 'ختمت المصحف كاملًا!'
                      : pending
                        ? `تابع وردك (${pageRangeLabel(pending.pages)})`
                        : 'ابدأ وردك القرآني اليوم'}
                  </h2>

                  {remaining > 0 && etaDate && (
                    <p className="hint small">
                      بمعدل {toArabicDigits(perDay)} صفحات يوميًا تختم بحلول <strong>{etaDate}</strong> بإذن الله.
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
                          <IconBookOpen size={18} /> متابعة القراءة
                        </button>
                        <button type="button" className="btn btn-ghost" onClick={replacePending}>
                          <IconShuffle size={15} /> صفحات أخرى
                        </button>
                      </div>
                    ) : remaining > 0 ? (
                      <button type="button" className="btn btn-primary big" onClick={drawNewWird}>
                        <IconSparkles size={18} /> سحب ورد جديد ({toArabicDigits(perDay)} صفحات)
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="calm-stats">
                <div>
                  <strong>{toArabicDigits(streak)}</strong>
                  <span>أيام متتالية</span>
                </div>
                <div>
                  <strong>{toArabicDigits(remaining)}</strong>
                  <span>صفحة متبقية</span>
                </div>
                <div>
                  <strong>{toArabicDigits(state.khatmaCount)}</strong>
                  <span>ختمات</span>
                </div>
              </div>

              {hasCompleted && (
                <div className="undo-row">
                  <button type="button" className="btn btn-ghost sm" onClick={undoLastCompletion}>
                    <IconUndo size={14} /> تراجع عن آخر إتمام
                  </button>
                </div>
              )}
            </section>

            <section className="card daily-verse-card">
              <div className="daily-verse-head">
                <span className="hero-eyebrow">آية اليوم</span>
                <span className="hint small">
                  سورة {dailyVerse.surahName} • الآية {toArabicDigits(dailyVerse.ayahNumber)}
                </span>
              </div>
              <p className="daily-verse-text">{dailyVerse.text}</p>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-ghost sm"
                  onClick={() => {
                    const [s, a] = dailyVerse.verseKey.split(':').map(Number);
                    player.play(
                      ayahAudioUrl(s, a, state.settings.reciterId),
                      `ayah:${dailyVerse.verseKey}`,
                      undefined,
                      1,
                      `سورة ${dailyVerse.surahName} • الآية ${toArabicDigits(dailyVerse.ayahNumber)}`
                    );
                  }}
                >
                  <IconPlay size={14} /> استماع
                </button>
                <button
                  type="button"
                  className="btn btn-ghost sm"
                  onClick={() => openInQiyam(dailyVerse.page, dailyVerse.verseKey)}
                >
                  <IconBookOpen size={14} /> المصحف
                </button>
                <button
                  type="button"
                  className="btn btn-ghost sm"
                  onClick={() =>
                    setShareDaily({
                      verseKey: dailyVerse.verseKey,
                      surahName: dailyVerse.surahName,
                      ayahNumber: dailyVerse.ayahNumber,
                      text: dailyVerse.text,
                    })
                  }
                >
                  <IconShare size={14} /> بطاقة
                </button>
              </div>
            </section>

            <div className="quick-surah-strip">
              {QUICK_SURAHS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="quick-chip"
                  onClick={() => openInQiyam(item.page, item.verseKey ?? null)}
                >
                  <strong>{item.label}</strong>
                  <span>{item.subtitle}</span>
                </button>
              ))}
            </div>
          </main>
        )}

        {/* ─── تبويب المصحف: يفتح مباشرة على الآيات ─── */}
        {tab === 'qiyam' && (
          <main className="content">
            <Suspense fallback={TabFallback}>
              <QiyamView
                readingMode={readingMode}
                tajweed={state.settings.tajweed}
                reciterId={state.settings.reciterId}
                highlights={state.highlights}
                recentPages={state.recentPages}
                onReciter={(id) => updateSettings({ reciterId: id })}
                onToggleTajweed={() => updateSettings({ tajweed: !state.settings.tajweed })}
                initialPage={qiyamJump?.page ?? null}
                initialVerseKey={qiyamJump?.verseKey ?? null}
                onClearInitial={() => setQiyamJump(null)}
                onFavorite={toggleFavorite}
                isFavorite={(key) => state.favorites.some((f) => f.verseKey === key)}
                onHighlight={setHighlight}
                onSetBookmark={setBookmark}
                onVisitPage={visitPage}
                onTrackMinute={trackMinute}
                onNotify={notify}
              />
            </Suspense>
          </main>
        )}

        {/* ─── تبويب التسميع: مفتاح تبديل هادئ بين الحر والمحدد ─── */}
        {tab === 'tasmee' && (
          <main className="content">
            <Suspense fallback={TabFallback}>
              <TasmeeView
                reciterId={state.settings.reciterId}
                sessions={state.tasmeeSessions}
                onSaveSession={(record) =>
                  setState((st) => ({ ...st, tasmeeSessions: [record, ...st.tasmeeSessions].slice(0, 30) }))
                }
              />
            </Suspense>
          </main>
        )}


        {/* ─── تبويب التجويد: أكاديمية التجويد الشاملة من الصفر إلى الإتقان ─── */}
        {tab === 'tajweed' && (
          <main className="content">
            <Suspense fallback={TabFallback}>
              <TajweedCourseView
                progress={state.tajweedCourse}
                reciterId={state.settings.reciterId}
                onToggleLesson={(lessonId, forceComplete) => {
                  setState((st) => {
                    const exists = st.tajweedCourse.completedLessons.includes(lessonId);
                    const shouldBeDone = forceComplete !== undefined ? forceComplete : !exists;
                    const nextList = shouldBeDone
                      ? exists
                        ? st.tajweedCourse.completedLessons
                        : [...st.tajweedCourse.completedLessons, lessonId]
                      : st.tajweedCourse.completedLessons.filter((x) => x !== lessonId);
                    return {
                      ...st,
                      tajweedCourse: { ...st.tajweedCourse, completedLessons: nextList },
                    };
                  });
                }}
                onSaveQuizScore={(lessonId, scorePct) => {
                  setState((st) => {
                    const prevBest = st.tajweedCourse.quizScores[lessonId] ?? 0;
                    return {
                      ...st,
                      tajweedCourse: {
                        ...st.tajweedCourse,
                        quizScores: {
                          ...st.tajweedCourse.quizScores,
                          [lessonId]: Math.max(prevBest, scorePct),
                        },
                      },
                    };
                  });
                }}
                onSelectLastLesson={(lessonId) => {
                  setState((st) => ({
                    ...st,
                    tajweedCourse: { ...st.tajweedCourse, lastLessonId: lessonId },
                  }));
                }}
                onSaveLearnerName={(learnerName) => {
                  setState((st) => ({
                    ...st,
                    tajweedCourse: { ...st.tajweedCourse, learnerName },
                  }));
                }}
                onOpenMushaf={(page, vk) => openInQiyam(page, vk ?? null)}
                onNotify={notify}
              />
            </Suspense>
          </main>
        )}

        {/* ─── تبويب رحلتي: يجمع التقويم والأجزاء والتدبّر والسجل بنظام مرتّب ─── */}
        {tab === 'journey' && (
          <main className="content">
            <div className="style-pills journey-tabs">
              <button
                type="button"
                className={journeySub === 'progress' ? 'pill active' : 'pill'}
                onClick={() => setJourneySub('progress')}
              >
                التقويم والإنجاز
              </button>
              <button
                type="button"
                className={journeySub === 'juz' ? 'pill active' : 'pill'}
                onClick={() => setJourneySub('juz')}
              >
                الأجزاء (٣٠)
              </button>
              <button
                type="button"
                className={journeySub === 'tadabbur' ? 'pill active' : 'pill'}
                onClick={() => setJourneySub('tadabbur')}
              >
                التدبّر والفواصل
              </button>
              <button
                type="button"
                className={journeySub === 'history' ? 'pill active' : 'pill'}
                onClick={() => setJourneySub('history')}
              >
                سجل الأوراد
              </button>
            </div>

            {journeySub === 'progress' && (
              <>
                <CalendarView
                  completedDays={completedDays}
                  wirdsByDayMap={dayWirdsMap}
                  onReviewWird={(w) => setReading({ wird: w, review: true })}
                />
                <Suspense fallback={TabFallback}>
                  <HistoryView
                    state={state}
                    streak={streak}
                    onOpenWird={(w, review) => setReading({ wird: w, review })}
                    onDeleteWird={deleteWird}
                  />
                </Suspense>
              </>
            )}

            {journeySub === 'juz' && (
              <JuzMap readPages={state.readPages} onOpenPage={(p) => openInQiyam(p)} />
            )}

            {journeySub === 'tadabbur' && (
              <Suspense fallback={TabFallback}>
                <FavoritesView
                  favorites={state.favorites}
                  bookmarks={state.bookmarks}
                  highlights={state.highlights}
                  reciterId={state.settings.reciterId}
                  onUpdateNote={(id, note) =>
                    setState((s) => ({
                      ...s,
                      favorites: s.favorites.map((f) => (f.id === id ? { ...f, note } : f)),
                    }))
                  }
                  onRemove={(id) => {
                    setState((s) => ({ ...s, favorites: s.favorites.filter((f) => f.id !== id) }));
                    notify('تمت الإزالة من المفضلة');
                  }}
                  onClearBookmark={clearBookmark}
                  onRemoveHighlight={(vk) => setHighlight(vk, null)}
                  onOpenPage={(page, vk) => openInQiyam(page, vk ?? null)}
                  onNotify={notify}
                />
              </Suspense>
            )}

            {journeySub === 'history' && (
              <Suspense fallback={TabFallback}>
                <HistoryView
                  state={state}
                  streak={streak}
                  onOpenWird={(w, review) => setReading({ wird: w, review })}
                  onDeleteWird={deleteWird}
                />
              </Suspense>
            )}
          </main>
        )}

        {/* ─── الإعدادات: تُفتح من أيقونة الترس في الأعلى ─── */}
        {tab === 'settings' && (
          <main className="content">
            <div className="row" style={{ marginTop: 0 }}>
              <button type="button" className="btn btn-ghost sm" onClick={() => setTab('home')}>
                <IconChevronRight size={16} /> العودة للرئيسية
              </button>
            </div>
            {!confirmReset ? (
              <Suspense fallback={TabFallback}>
                <SettingsView
                  state={state}
                  onChange={updateSettings}
                  onImport={handleImport}
                  onResetAll={() => setConfirmReset(true)}
                  onNotify={notify}
                />
              </Suspense>
            ) : (
              <div className="card">
                <h3>تصفير كل البيانات؟</h3>
                <p className="hint">
                  سيتم حذف الصفحات المقروءة والأوراد والمفضلة والفواصل نهائيًا. يُنصح بتصدير نسخة احتياطية أولًا.
                </p>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      localStorage.removeItem(STORAGE_KEY);
                      setState(loadState());
                      setConfirmReset(false);
                      notify('تم تصفير البيانات');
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

      {/* شريط سفلي هادئ من ٥ تبويبات متوازنة */}
      <nav className="mobile-dock glass" aria-label="التنقل السريع">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'dock-tab active' : 'dock-tab'}
            onClick={() => setTab(item.id)}
          >
            <span className="dock-tab-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {shareDaily && (
        <Suspense fallback={null}>
          <AyahCardModal ayah={shareDaily} onClose={() => setShareDaily(null)} onNotify={notify} />
        </Suspense>
      )}

      {toast && <div className="copy-toast">{toast}</div>}
    </div>
  );
}
