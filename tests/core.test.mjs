import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('ملف النصوص الموحّد quran-text.txt يحتوي على جميع آيات القرآن (٦٢٣٦ آية)', () => {
  const txt = fs.readFileSync(path.join(ROOT, 'public/tilawa-data/quran-text.txt'), 'utf8');
  const lines = txt.trim().split(/\r?\n/);
  assert.equal(lines.length, 6236);
  assert.ok(lines[0].includes('بِسْمِ'));
});

test('بيانات مصحف المدينة (mushaf.json و field.json) مكتملة وصحيحة (٦٠٤ صفحات و١١٤ سورة)', () => {
  const mushaf = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/tilawa-data/mushaf.json'), 'utf8'));
  const field = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/tilawa-data/field.json'), 'utf8'));
  assert.equal(mushaf.pages.length, 604);
  assert.equal(field.ayahs.length, 114);
  assert.equal(field.namesAr.length, 114);
});

test('عدم وجود الملف المكرر الضخم quran.json لتخفيف حجم الحزمة', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'public/tilawa-data/quran.json')), false);
});

test('سلامة ملفات التكوين (package.json و manifest.webmanifest و tsconfig.json)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8'));
  const tsconfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8'));
  assert.equal(pkg.scripts.build, 'tsc -b && vite build');
  assert.equal(manifest.dir, 'rtl');
  assert.equal(tsconfig.compilerOptions.strict, true);
});

test('سلامة بنية المسرح ثلاثي الأبعاد ووجود دالة destroy لمنع تسريب WebGL', () => {
  const mushafTs = fs.readFileSync(path.join(ROOT, 'src/tilawa/mushaf.ts'), 'utf8');
  const stageTsx = fs.readFileSync(path.join(ROOT, 'src/components/TilawaStage.tsx'), 'utf8');
  assert.ok(mushafTs.includes('destroy()'), 'mushaf.ts must implement destroy()');
  assert.ok(stageTsx.includes('destroy()'), 'TilawaStage.tsx must invoke destroy() on cleanup');
});

test('الأيقونات المذكورة في manifest موجودة فعليًا، وفيها أيقونة maskable', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, 'public', icon.src)), `missing icon ${icon.src}`);
  }
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable' && i.type === 'image/png'));
});

test('index.html يربط apple-touch-icon الموجودة، و service worker يملك كاشًا محدود الحجم', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('apple-touch-icon.png'));
  assert.ok(fs.existsSync(path.join(ROOT, 'public/apple-touch-icon.png')));
  const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  assert.ok(sw.includes('MAX_RUNTIME_ENTRIES'));
});

test('جميع القراء لهم مجلد EveryAyah ومعرّفات فريدة', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/lib/quranMeta.ts'), 'utf8');
  const ids = [...src.matchAll(/\{ id: '([a-z_]+)', name:/g)].map((m) => m[1]);
  const folders = [...src.matchAll(/everyAyahFolder: '([^']+)'/g)].map((m) => m[1]);
  assert.equal(ids.length, 18);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(folders.length, ids.length);
});

test('منهج أكاديمية التجويد مكتمل (٦ مستويات و٢٨ درسًا بأمثلة صوتية واختبارات)', () => {
  const l13 = fs.readFileSync(path.join(ROOT, 'src/data/tajweedLevels1to3.ts'), 'utf8');
  const l46 = fs.readFileSync(path.join(ROOT, 'src/data/tajweedLevels4to6.ts'), 'utf8');
  const combined = l13 + '\n' + l46;
  const levelIds = [...combined.matchAll(/id: 'level-(\d+)'/g)].map((m) => m[1]);
  const lessonOrders = [...combined.matchAll(/order: (\d+),/g)].map((m) => Number(m[1]));
  const quizPrompts = [...combined.matchAll(/prompt: '/g)];
  const audioExamples = [...combined.matchAll(/surahName: '/g)];
  assert.equal(levelIds.length, 6, 'must have 6 levels');
  assert.equal(lessonOrders.length, 28, 'must have 28 lessons');
  assert.equal(new Set(lessonOrders).size, 28, 'lesson orders must be unique 1..28');
  assert.ok(quizPrompts.length >= 60, 'must have at least 60 quiz questions across the course');
  assert.ok(audioExamples.length >= 50, 'must have at least 50 Quranic audio examples');
});

test('مقاطع التجويد المحفوظة داخل الموقع موجودة وتحت حد الرفع (٢٦ ميجا)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/data/tajweedVideos.ts'), 'utf8');
  const files = [...src.matchAll(/file: '([a-z0-9-]+\.mp4)'/g)].map((m) => m[1]);
  assert.equal(files.length, 6, 'must have 6 locally hosted lesson videos');
  for (const f of files) {
    const p = path.join(ROOT, 'public/videos', f);
    assert.ok(fs.existsSync(p), `missing local video ${f}`);
    assert.ok(fs.statSync(p).size < 26 * 1024 * 1024, `local video too large ${f}`);
  }
});
