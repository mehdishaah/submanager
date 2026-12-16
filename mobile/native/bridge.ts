import type { HttpReq } from '@/lib/platform';
import { nativeHttp } from './http';
import { secureAvailable, secureGet, secureSet } from './secure';

/**
 * پل بومی اندروید — پیاده‌سازی کامل اینترفیس DesktopBridge از src/lib/platform.ts.
 * ⚠️ انتساب `window.desktop` باید **همگام و در سطح ماژول** باشد و هیچ await در سطح
 * ماژول نداشته باشد؛ وگرنه platform.ts مقدار isDesktop=false می‌گیرد و HTTP با CORS می‌شکند.
 * این فایل نباید هیچ import زمان‌اجرایی از src/ داشته باشد (فقط import نوع).
 */
export const APP_VERSION = '2.0.0';

const IDB_NAME = 'subman';
const IDB_STORE = 'kv';

function idbOpen(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key: string): Promise<Uint8Array | null> {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const r = db.transaction(IDB_STORE).objectStore(IDB_STORE).get(key);
    r.onsuccess = () => {
      const v = r.result as Uint8Array | ArrayBuffer | null | undefined;
      if (!v) resolve(null);
      else if (v instanceof Uint8Array) resolve(v);
      else if (v instanceof ArrayBuffer) resolve(new Uint8Array(v));
      else resolve(null);
    };
    r.onerror = () => reject(r.error);
  });
}

async function idbSet(key: string, val: Uint8Array): Promise<boolean> {
  const db = await idbOpen();
  return new Promise<boolean>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(val, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

/** خطاهای ذخیره‌سازی را می‌توان در UI به کاربر نشان داد (توست) */
type PersistErrorHandler = (msg: string) => void;
let persistErrHandler: PersistErrorHandler | null = null;
export function setPersistErrorHandler(fn: PersistErrorHandler | null) {
  persistErrHandler = fn;
}

// ── انتساب همگام و بلافاصله (قبل از بارگذاری platform.ts) ──
(window as unknown as { desktop: unknown }).desktop = {
  dbLoad: (): Promise<Uint8Array | null> => idbGet('db'),
  dbSave: async (bytes: Uint8Array): Promise<boolean> => {
    try {
      return await idbSet('db', bytes);
    } catch (e) {
      console.error('dbSave failed', e);
      persistErrHandler?.('ذخیره‌سازی پایگاه داده در حافظه دستگاه انجام نشد.');
      return false;
    }
  },
  secretGet: (): Promise<string> => secureGet(),
  secretSet: (v: string): Promise<boolean> => secureSet(v),
  http: (req: HttpReq) => nativeHttp(req),
  info: async () => ({
    version: APP_VERSION,
    dbPath: 'IndexedDB (داخل برنامه)',
    dataDir: '',
    secure: await secureAvailable(),
  }),
  openDataDir: async (): Promise<void> => {},
};

