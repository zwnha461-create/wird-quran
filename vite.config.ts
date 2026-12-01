import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
// base: './' يضمن عمل الموقع تلقائيًا على GitHub Pages وأي نطاق فرعي أو مخصص بدون تعديل
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});
