// ─── قاعدة البيانات المحلية (IndexedDB) للعمل الكامل بدون إنترنت ──────────────
// تحفظ صفحات المصحف والتفاسير محليًا داخل المتصفح لتفتح فورًا في المرات التالية.

const DB_NAME = 'wird-quran-offline-v3';
const DB_VERSION = 1;
const STORE_PAGES = 'pages';
const STORE_TAFSIR = 'tafsir';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PAGES)) db.createObjectStore(STORE_PAGES);
      if (!db.objectStoreNames.contains(STORE_TAFSIR)) db.createObjectStore(STORE_TAFSIR);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetPage<T>(page: number): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_PAGES, 'readonly');
      const req = tx.objectStore(STORE_PAGES).get(page);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function idbPutPage<T>(page: number, data: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PAGES, 'readwrite');
      tx.objectStore(STORE_PAGES).put(data, page);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // نتجاهل بهدوء إذا كانت المساحة محظورة
  }
}

export async function idbGetTafsir<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_TAFSIR, 'readonly');
      const req = tx.objectStore(STORE_TAFSIR).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function idbPutTafsir<T>(key: string, data: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_TAFSIR, 'readwrite');
      tx.objectStore(STORE_TAFSIR).put(data, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // تجاهل
  }
}

export async function idbCountCachedPages(): Promise<number> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_PAGES, 'readonly');
      const req = tx.objectStore(STORE_PAGES).count();
      req.onsuccess = () => resolve(req.result ?? 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

export async function idbClearAll(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_PAGES, STORE_TAFSIR], 'readwrite');
      tx.objectStore(STORE_PAGES).clear();
      tx.objectStore(STORE_TAFSIR).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // تجاهل
  }
}
