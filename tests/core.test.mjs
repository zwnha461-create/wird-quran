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
