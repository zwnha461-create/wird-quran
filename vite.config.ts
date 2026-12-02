import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
// base: './' يضمن عمل الموقع تلقائيًا على GitHub Pages وأي نطاق فرعي أو مخصص بدون تعديل
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    dedupe: ['onnxruntime-web'],
    // بناء onnxruntime-web غير المُدمج (كما في تطبيق Tilawa المرجعي): ملفات .wasm/.mjs
    // تُجلب وقت التشغيل من CDN المشروع عبر wasmPaths التي يضبطها ‎@tilawa/core‎،
    // فلا تُنسخ ٢٨ MB من ملفات ORT إلى dist ولا تُضخَّم الحزمة.
    conditions: ['onnxruntime-web-use-extern-wasm'],
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web'],
  },
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});
