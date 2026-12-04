// ─── أكاديمية التجويد — كورس شامل من الصفر إلى الإتقان التام ───────────────────
import { useEffect, useMemo, useState } from 'react';
import {
  TAJWEED_LEVELS,
  TOTAL_TAJWEED_LESSONS,
  TAJWEED_COLOR_GUIDE,
  getAdjacentLessons,
  getLessonById,
  getNextLesson,
  type TajweedLesson,
} from '../data/tajweedCurriculum';
import { LESSON_VIDEOS, LOCAL_VIDEOS, TAJWEED_VIDEO_COURSE } from '../data/tajweedVideos';
import { ayahAudioUrl, player, type AudioSnapshot } from '../lib/audio';
import { toArabicDigits, type TajweedCourseProgress } from '../lib/store';
import MakharijLab from './MakharijLab';
import TajweedCertificateModal from './TajweedCertificateModal';
import {
  IconAward,
  IconBookOpen,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconGraduation,
  IconPlay,
  IconSparkles,
  IconStop,
  IconVolume,
} from './Icons';

interface Props {
  progress: TajweedCourseProgress;
  reciterId: string;
  onToggleLesson: (lessonId: string, forceComplete?: boolean) => void;
  onSaveQuizScore: (lessonId: string, scorePct: number) => void;
  onSelectLastLesson: (lessonId: string) => void;
  onSaveLearnerName: (name: string) => void;
  onOpenMushaf: (page: number, verseKey?: string | null) => void;
  onNotify: (msg: string) => void;
}

type AcademySubTab = 'curriculum' | 'makharij' | 'colors';
type LessonTab = 'explain' | 'examples' | 'watch' | 'quiz';

/** إبراز موضع الحكم التجويدي داخل الآية القرآنية */
function HighlightedAyah({ text, highlight, color }: { text: string; highlight: string; color: string }) {
  const idx = text.indexOf(highlight);
  if (idx === -1) return <>{text}</>;
  const before = text.slice(0, idx);
  const after = text.slice(idx + highlight.length);
  return (
    <>
      {before}
      <mark className="tj-mark" style={{ color, background: `${color}18`, borderBottomColor: color }}>
        {highlight}
      </mark>
      {after}
    </>
  );
}

export default function TajweedCourseView({
  progress,
  reciterId,
  onToggleLesson,
  onSaveQuizScore,
  onSelectLastLesson,
  onSaveLearnerName,
  onOpenMushaf,
  onNotify,
}: Props) {
  const [subTab, setSubTab] = useState<AcademySubTab>('curriculum');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [lessonTab, setLessonTab] = useState<LessonTab>('explain');
  const [slowMode, setSlowMode] = useState<boolean>(true);
  const [showCert, setShowCert] = useState(false);

  // توسيع مستوى واحد فقط في كل مرة للحفاظ على الهدوء وعدم التشتيت
  const nextRecommended = useMemo(() => getNextLesson(progress.completedLessons), [progress.completedLessons]);
  const [expandedLevelId, setExpandedLevelId] = useState<string>(nextRecommended.levelId);

  // حالة الصوت الحي
  const [audioSnap, setAudioSnap] = useState<AudioSnapshot>(() => player.snapshot());
  useEffect(() => player.subscribe(setAudioSnap), []);

  // حالة اختبار الدرس الحالي
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const completedSet = useMemo(() => new Set(progress.completedLessons), [progress.completedLessons]);
  const completedCount = progress.completedLessons.length;
  const overallPct = Math.round((completedCount / TOTAL_TAJWEED_LESSONS) * 100);

  const avgQuizScore = useMemo(() => {
    const vals = Object.values(progress.quizScores);
    if (vals.length === 0) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }, [progress.quizScores]);

  const activeLesson: TajweedLesson | null = useMemo(() => getLessonById(activeLessonId), [activeLessonId]);

  const openLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setLessonTab('explain');
    setAnswers({});
    setQuizSubmitted(false);
    onSelectLastLesson(lessonId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const playExampleAudio = (key: string, surah: number, ayah: number, label: string) => {
    if (audioSnap.key === key && !audioSnap.paused) {
      player.stop();
      return;
    }
    const rate = slowMode ? 0.8 : 1;
    player.play(ayahAudioUrl(surah, ayah, reciterId), key, undefined, rate, label);
  };

  // ─── شاشة الدرس التفاعلي المركّزة ───────────────────────────────────────────
  if (activeLesson) {
    const lessonVideos = LESSON_VIDEOS[activeLesson.id] ?? [];
    const localVideo = LOCAL_VIDEOS[activeLesson.id];
    const isDone = completedSet.has(activeLesson.id);
    const { prev, next } = getAdjacentLessons(activeLesson.id);
    const totalQ = activeLesson.quiz.length;
    const answeredCount = Object.keys(answers).length;
    const correctCount = activeLesson.quiz.reduce(
      (acc, q, i) => (answers[i] === q.correctIndex ? acc + 1 : acc),
      0
    );
    const currentScorePct = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;

    const handleSubmitQuiz = () => {
      setQuizSubmitted(true);
      onSaveQuizScore(activeLesson.id, currentScorePct);
      if (currentScorePct >= 70) {
        onToggleLesson(activeLesson.id, true);
        onNotify(`أحسنت! اجتزت الاختبار بنسبة ${toArabicDigits(currentScorePct)}٪ وتم تسجيل إتمام الدرس`);
      } else {
        onNotify(`النتيجة ${toArabicDigits(currentScorePct)}٪ — راجع الشرح وجرّب مرة أخرى`);
      }
    };

    return (
      <div className="tj-lesson-view">
        {/* شريط علوي رشيق وهادئ */}
        <div className="slim-bar">
          <button
            type="button"
            className="btn btn-ghost sm"
            onClick={() => {
              player.stop();
              setActiveLessonId(null);
            }}
          >
            <IconChevronRight size={16} /> المنهج
          </button>

          <span className="slim-bar-title">
            الدرس {toArabicDigits(activeLesson.order)} من {toArabicDigits(TOTAL_TAJWEED_LESSONS)}
          </span>

          <button
            type="button"
            className={isDone ? 'btn btn-primary sm' : 'btn btn-ghost sm'}
            onClick={() => onToggleLesson(activeLesson.id)}
          >
            <IconCheck size={15} /> {isDone ? 'مكتمل' : 'إتمام'}
          </button>
        </div>

        {/* بطاقة عنوان الدرس */}
        <section className="card tj-lesson-header">
          <div className="tj-lesson-meta">
            <span className="tj-pill-tag" style={{ color: activeLesson.colorTag, background: `${activeLesson.colorTag}15` }}>
              الدرس {toArabicDigits(activeLesson.order)}
            </span>
            <span className="hint small">
              <IconClock size={13} /> {toArabicDigits(activeLesson.durationMin)} دقائق
            </span>
            {progress.quizScores[activeLesson.id] != null && (
              <span className="hint small">
                أعلى اختبار: <strong>{toArabicDigits(progress.quizScores[activeLesson.id])}٪</strong>
              </span>
            )}
          </div>

          <h2>{activeLesson.title}</h2>
          <p className="hint">{activeLesson.subtitle}</p>

          {activeLesson.keyLetters && activeLesson.keyLetters.length > 0 && (
            <div className="letter-chips" style={{ marginTop: 12 }}>
              {activeLesson.keyLetters.map((lt) => (
                <span
                  key={lt}
                  className="letter-chip"
                  style={{ borderColor: activeLesson.colorTag, color: activeLesson.colorTag }}
                >
                  {lt}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* ٣ تبويبات واضحة داخل الدرس (بدون تكدّس) */}
        <div className="style-pills tj-lesson-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={lessonTab === 'explain'}
            className={lessonTab === 'explain' ? 'pill active' : 'pill'}
            onClick={() => setLessonTab('explain')}
          >
            الشرح والقواعد
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lessonTab === 'examples'}
            className={lessonTab === 'examples' ? 'pill active' : 'pill'}
            onClick={() => setLessonTab('examples')}
          >
            الأمثلة الصوتية ({toArabicDigits(activeLesson.examples.length)})
          </button>
          {(lessonVideos.length > 0 || localVideo) && (
            <button
              type="button"
              role="tab"
              aria-selected={lessonTab === 'watch'}
              className={lessonTab === 'watch' ? 'pill active' : 'pill'}
              onClick={() => setLessonTab('watch')}
            >
              شاهد وطبّق ({toArabicDigits(lessonVideos.length + (localVideo ? 1 : 0))})
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={lessonTab === 'quiz'}
            className={lessonTab === 'quiz' ? 'pill active' : 'pill'}
            onClick={() => setLessonTab('quiz')}
          >
            اختبار الإتقان ({toArabicDigits(activeLesson.quiz.length)})
          </button>
        </div>

        {/* التبويب ١: الشرح والقواعد */}
        {lessonTab === 'explain' && (
          <div className="tj-stack">
            <section className="card">
              <h3 className="tj-sec-title">خلاصة الحكم</h3>
              <p className="tj-body-text">{activeLesson.summary}</p>

              <div className="tj-rules-list">
                {activeLesson.rules.map((r) => (
                  <div key={r.title} className="tj-rule-item">
                    <div className="tj-rule-head">
                      <strong>{r.title}</strong>
                      {r.harakat && <span className="tj-harakat-badge">{r.harakat}</span>}
                    </div>
                    <p>{r.detail}</p>
                    {r.letters && (
                      <div className="letter-chips" style={{ marginTop: 8 }}>
                        {r.letters.map((lt) => (
                          <span key={lt} className="letter-chip small">
                            {lt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="card tj-tip-card">
              <h3 className="tj-sec-title">كيف تنطقها بدقة؟</h3>
              <p className="tj-body-text">{activeLesson.howToArticulate}</p>
            </section>

            <section className="card tj-warn-card">
              <h3 className="tj-sec-title">أخطاء شائعة احذرها (اللحن)</h3>
              <ul className="tj-mistakes-list">
                {activeLesson.commonMistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </section>

            {activeLesson.poem && (
              <section className="card tj-poem-card">
                <span className="hero-eyebrow">الشاهد من {activeLesson.poem.source}</span>
                {activeLesson.poem.lines.map((line) => (
                  <p key={line} className="tj-poem-line">
                    {line}
                  </p>
                ))}
              </section>
            )}

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={() => setLessonTab('examples')}>
                انتقل للأمثلة الصوتية <IconChevronLeft size={16} />
              </button>
            </div>
          </div>
        )}

        {/* التبويب ٢: الأمثلة القرآنية الصوتية */}
        {lessonTab === 'examples' && (
          <div className="tj-stack">
            <div className="tj-speed-bar">
              <span className="hint small">
                <IconVolume size={15} /> سرعة الاستماع التعليمي:
              </span>
              <div className="row" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className={slowMode ? 'pill active' : 'pill'}
                  onClick={() => setSlowMode(true)}
                >
                  بطيء للتدريب (٠.٨×)
                </button>
                <button
                  type="button"
                  className={!slowMode ? 'pill active' : 'pill'}
                  onClick={() => setSlowMode(false)}
                >
                  طبيعي (١×)
                </button>
              </div>
            </div>

            {activeLesson.examples.map((ex, i) => {
              const audioKey = `tj:${activeLesson.id}:${i}`;
              const isPlaying = audioSnap.key === audioKey && !audioSnap.paused;
              return (
                <section key={`${ex.surah}:${ex.ayah}:${i}`} className="card tj-example-card">
                  <div className="tj-example-head">
                    <span className="hint small">
                      سورة {ex.surahName} • الآية {toArabicDigits(ex.ayah)}
                    </span>
                    <span className="hint small">صفحة {toArabicDigits(ex.page)}</span>
                  </div>

                  <p className="tj-ayah-text">
                    <HighlightedAyah text={ex.text} highlight={ex.highlight} color={activeLesson.colorTag} />
                  </p>

                  <p className="hint small tj-example-note">{ex.note}</p>

                  <div className="row">
                    <button
                      type="button"
                      className={isPlaying ? 'btn btn-primary sm' : 'btn btn-ghost sm'}
                      onClick={() =>
                        playExampleAudio(
                          audioKey,
                          ex.surah,
                          ex.ayah,
                          `${ex.surahName} • الآية ${toArabicDigits(ex.ayah)}`
                        )
                      }
                    >
                      {isPlaying ? <IconStop size={14} /> : <IconPlay size={14} />}
                      {isPlaying ? 'إيقاف' : 'استماع للآية'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost sm"
                      onClick={() => {
                        player.stop();
                        onOpenMushaf(ex.page, `${ex.surah}:${ex.ayah}`);
                      }}
                    >
                      <IconBookOpen size={14} /> افتح في المصحف
                    </button>
                  </div>
                </section>
              );
            })}

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={() => setLessonTab('quiz')}>
                اختبر إتقانك للدرس <IconChevronLeft size={16} />
              </button>
            </div>
          </div>
        )}

        {/* التبويب ٣: مقاطع مرئية من كورس التجويد المصوَّر */}
        {lessonTab === 'watch' && (lessonVideos.length > 0 || localVideo) && (
          <div className="tj-stack">
            <section className="card tj-video-intro">
              <h3 className="tj-sec-title">شاهد وطبّق — {TAJWEED_VIDEO_COURSE.name}</h3>
              <p className="tj-body-text">
                مقاطع من كورس «{TAJWEED_VIDEO_COURSE.name}» لـ{TAJWEED_VIDEO_COURSE.teacher}،
                مختارة لموضوع هذا الدرس: شاهد الشرح باللوحات التعليمية، ثم عُد للأمثلة الصوتية
                والاختبار.{' '}
                <a href={TAJWEED_VIDEO_COURSE.playlistUrl} target="_blank" rel="noreferrer">
                  قائمة الحلقات كاملة على يوتيوب
                </a>
              </p>
            </section>

            {localVideo && (
              <section className="card tj-video-card">
                <h4 className="tj-video-title">{localVideo.title}</h4>
                <p className="hint small">
                  {localVideo.note} — نسخة محفوظة داخل الموقع نفسه: شغّلها مرة واحدة وأنت متصل
                  بالإنترنت، وبعدها تتوفر لك بدون نت (الحجم ~{toArabicDigits(localVideo.sizeMb)} ميجا).
                </p>
                <div className="tj-video-frame">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={`${import.meta.env.BASE_URL}videos/${localVideo.file}`}
                    onPlay={(e) => {
                      const url = e.currentTarget.currentSrc;
                      if ('caches' in window) {
                        caches
                          .open('wird-videos-v1')
                          .then(async (c) => {
                            if (!(await c.match(url))) await c.add(url);
                          })
                          .catch(() => undefined);
                      }
                    }}
                  />
                </div>
              </section>
            )}

            {lessonVideos.map((v) => (
              <section key={v.youtubeId + v.title} className="card tj-video-card">
                <h4 className="tj-video-title">{v.title}</h4>
                {v.note && <p className="hint small">{v.note}</p>}
                <div className="tj-video-frame">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}`}
                    title={v.title}
                    loading="lazy"
                    allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </section>
            ))}

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={() => setLessonTab('quiz')}>
                اختبر إتقانك للدرس <IconChevronLeft size={16} />
              </button>
            </div>
          </div>
        )}

        {/* التبويب ٤: اختبار الإتقان التفاعلي */}
        {lessonTab === 'quiz' && (
          <div className="tj-stack">
            {activeLesson.quiz.map((q, qi) => {
              const picked = answers[qi];
              return (
                <section key={q.prompt} className="card tj-quiz-card">
                  <p className="tj-quiz-q">
                    <span className="tj-q-num">{toArabicDigits(qi + 1)}.</span> {q.prompt}
                  </p>
                  <div className="tj-quiz-options">
                    {q.options.map((opt, oi) => {
                      let cls = 'tj-opt';
                      if (!quizSubmitted && picked === oi) cls += ' selected';
                      if (quizSubmitted) {
                        if (oi === q.correctIndex) cls += ' correct';
                        else if (picked === oi) cls += ' wrong';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={cls}
                          disabled={quizSubmitted}
                          onClick={() => setAnswers((prevAns) => ({ ...prevAns, [qi]: oi }))}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <p className="tj-quiz-explain">
                      {picked === q.correctIndex ? '✓ إجابة صحيحة: ' : '✕ التوضيح: '}
                      {q.explanation}
                    </p>
                  )}
                </section>
              );
            })}

            {!quizSubmitted ? (
              <button
                type="button"
                className="btn btn-primary big full"
                disabled={answeredCount < totalQ}
                onClick={handleSubmitQuiz}
              >
                تصحيح الاختبار ({toArabicDigits(answeredCount)} / {toArabicDigits(totalQ)})
              </button>
            ) : (
              <section className="card tj-quiz-result">
                <div className="tj-result-score">
                  <strong>{toArabicDigits(currentScorePct)}٪</strong>
                  <span>
                    {currentScorePct >= 70
                      ? 'ممتاز! أتقنت هذا الدرس بنجاح'
                      : 'راجع النقاط ثم أعد المحاولة للوصول لـ ٧٠٪ فأكثر'}
                  </span>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setAnswers({});
                      setQuizSubmitted(false);
                    }}
                  >
                    إعادة الاختبار
                  </button>
                  {next && (
                    <button type="button" className="btn btn-primary" onClick={() => openLesson(next.id)}>
                      الدرس التالي: {next.title} <IconChevronLeft size={16} />
                    </button>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {/* تنقل سريع بين الدرس السابق والتالي */}
        <div className="tj-lesson-nav">
          {prev ? (
            <button type="button" className="btn btn-ghost sm" onClick={() => openLesson(prev.id)}>
              <IconChevronRight size={15} /> السابق
            </button>
          ) : (
            <span />
          )}
          {next && (
            <button type="button" className="btn btn-ghost sm" onClick={() => openLesson(next.id)}>
              التالي <IconChevronLeft size={15} />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ─── الواجهة الرئيسية لأكاديمية التجويد (هادئة ومرتّبة) ──────────────────────
  return (
    <div className="tj-academy">
      {/* بطاقة التقدّم الهادئة */}
      <section className="card tj-hero-card">
        <div className="tj-hero-top">
          <div>
            <span className="hero-eyebrow">رواية حفص عن عاصم • طريق الشاطبية</span>
            <h2 className="tj-hero-title">أكاديمية التجويد الشاملة</h2>
            <p className="hint small">
              مسار عملي متدرّج من الصفر إلى الإتقان في {toArabicDigits(TAJWEED_LEVELS.length)} مستويات و
              {toArabicDigits(TOTAL_TAJWEED_LESSONS)} درسًا تفاعليًا بالصوت والاختبارات.
            </p>
          </div>
          <div className="tj-hero-pct">
            <strong>{toArabicDigits(overallPct)}٪</strong>
            <span>الإنجاز</span>
          </div>
        </div>

        <div className="tj-progress-track" aria-label="نسبة إنجاز الكورس">
          <div className="tj-progress-fill" style={{ width: `${overallPct}%` }} />
        </div>

        <div className="calm-stats" style={{ marginTop: 14 }}>
          <div>
            <strong>
              {toArabicDigits(completedCount)}/{toArabicDigits(TOTAL_TAJWEED_LESSONS)}
            </strong>
            <span>درس مكتمل</span>
          </div>
          <div>
            <strong>{avgQuizScore > 0 ? `${toArabicDigits(avgQuizScore)}٪` : '—'}</strong>
            <span>متوسط الاختبارات</span>
          </div>
          <div>
            <strong>{toArabicDigits(TAJWEED_LEVELS.length)}</strong>
            <span>مستويات</span>
          </div>
        </div>

        <div className="row" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openLesson(nextRecommended.id)}
          >
            <IconGraduation size={17} />
            {completedCount === 0
              ? 'ابدأ الدرس الأول'
              : completedCount >= TOTAL_TAJWEED_LESSONS
                ? 'مراجعة الدرس الختامي'
                : `تابع: ${nextRecommended.title}`}
          </button>

          <button type="button" className="btn btn-ghost" onClick={() => setShowCert(true)}>
            <IconAward size={16} /> الشهادة
          </button>
        </div>
      </section>

      {/* ٣ أقسام فرعية فقط للحفاظ على الهدوء */}
      <div className="style-pills journey-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'curriculum'}
          className={subTab === 'curriculum' ? 'pill active' : 'pill'}
          onClick={() => setSubTab('curriculum')}
        >
          المنهج (٦ مستويات)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'makharij'}
          className={subTab === 'makharij' ? 'pill active' : 'pill'}
          onClick={() => setSubTab('makharij')}
        >
          مختبر المخارج
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'colors'}
          className={subTab === 'colors' ? 'pill active' : 'pill'}
          onClick={() => setSubTab('colors')}
        >
          دليل الألوان
        </button>
      </div>

      {/* ١) المنهج المتدرج (٦ مستويات) */}
      {subTab === 'curriculum' && (
        <div className="tj-levels-list">
          {TAJWEED_LEVELS.map((lvl) => {
            const lvlDone = lvl.lessons.filter((l) => completedSet.has(l.id)).length;
            const lvlPct = Math.round((lvlDone / lvl.lessons.length) * 100);
            const isOpen = expandedLevelId === lvl.id;
            return (
              <section key={lvl.id} className={isOpen ? 'card tj-level-card open' : 'card tj-level-card'}>
                <button
                  type="button"
                  className="tj-level-toggle"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedLevelId(isOpen ? '' : lvl.id)}
                >
                  <div className="tj-level-head-main">
                    <span
                      className="tj-level-badge"
                      style={{ color: lvl.accentHex, background: `${lvl.accentHex}16` }}
                    >
                      {lvl.badge}
                    </span>
                    <h3>{lvl.title}</h3>
                    <p className="hint small">{lvl.description}</p>
                  </div>
                  <div className="tj-level-right">
                    <span className="tj-level-count">
                      {toArabicDigits(lvlDone)}/{toArabicDigits(lvl.lessons.length)}
                    </span>
                    <div className="tj-mini-bar">
                      <div style={{ width: `${lvlPct}%`, background: lvl.accentHex }} />
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="tj-lessons-list">
                    {lvl.lessons.map((lesson) => {
                      const done = completedSet.has(lesson.id);
                      const score = progress.quizScores[lesson.id];
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          className={done ? 'tj-lesson-row done' : 'tj-lesson-row'}
                          onClick={() => openLesson(lesson.id)}
                        >
                          <span className={done ? 'tj-lesson-num done' : 'tj-lesson-num'}>
                            {done ? <IconCheck size={14} /> : toArabicDigits(lesson.order)}
                          </span>
                          <div className="tj-lesson-info">
                            <strong>{lesson.title}</strong>
                            <span>{lesson.subtitle}</span>
                          </div>
                          <div className="tj-lesson-tail">
                            {score != null && <span className="tj-score-chip">{toArabicDigits(score)}٪</span>}
                            <IconChevronLeft size={16} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* ٢) مختبر مخارج الحروف التفاعلي */}
      {subTab === 'makharij' && (
        <section className="card">
          <div className="tj-sec-intro">
            <h3>مختبر مخارج الحروف التفاعلي</h3>
            <p className="hint small">
              تعرّف على المخارج العامة الخمسة والمخارج السبعة عشر الخاصة بالضغط المباشر على خريطة جهاز النطق.
            </p>
          </div>
          <MakharijLab />
        </section>
      )}

      {/* ٣) دليل ألوان مصحف التجويد مع استماع فوري */}
      {subTab === 'colors' && (
        <div className="tj-colors-grid">
          {TAJWEED_COLOR_GUIDE.map((item) => {
            const key = `tj-color:${item.id}`;
            const playing = audioSnap.key === key && !audioSnap.paused;
            return (
              <section key={item.id} className="card tj-color-card">
                <div className="tj-color-head">
                  <span className="tj-color-swatch" style={{ background: item.colorHex }} />
                  <strong>{item.name}</strong>
                </div>
                <p className="hint small">{item.rule}</p>
                <p className="tj-color-sample" style={{ color: item.colorHex }}>
                  {item.sample}
                </p>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="hint small">
                    سورة {item.surahName} • {toArabicDigits(item.ayah)}
                  </span>
                  <button
                    type="button"
                    className={playing ? 'btn btn-primary sm' : 'btn btn-ghost sm'}
                    onClick={() =>
                      playExampleAudio(
                        key,
                        item.surah,
                        item.ayah,
                        `${item.name} — سورة ${item.surahName}`
                      )
                    }
                  >
                    {playing ? <IconStop size={13} /> : <IconPlay size={13} />}
                    {playing ? 'إيقاف' : 'استماع'}
                  </button>
                </div>
              </section>
            );
          })}
          <section className="card tj-color-note">
            <IconSparkles size={18} />
            <p className="hint small">
              يمكنك تفعيل «ألوان التجويد» داخل تبويب <strong>المصحف</strong> أو <strong>القارئ</strong> من زر
              «أدوات / خيارات» لتطبيق ما تتعلمه مباشرة أثناء وردك اليومي.
            </p>
          </section>
        </div>
      )}

      {showCert && (
        <TajweedCertificateModal
          completedCount={completedCount}
          totalLessons={TOTAL_TAJWEED_LESSONS}
          avgScore={avgQuizScore}
          learnerName={progress.learnerName}
          onSaveName={onSaveLearnerName}
          onClose={() => setShowCert(false)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
