// لایه انتزاعی پلتفرم: نسخه دسکتاپ (Electron) از فایل و حافظه امن ویندوز استفاده میکند
// و نسخه مرورگر (برای پیشنمایش) از IndexedDB / localStorage.
// و نسخه اندروید (Capacitor) از پلاگینهای بومی SQLite Preferences Filesystem استفاده میکند.

export interface HttpReq {
  url: string;
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  body?: string;
  timeout: number;
}
export type RawResponse = { status: number; text: string } | { netError: string; timeout: boolean };

interface DesktopBridge {
  dbLoad(): Promise<Uint8Array | null>;
  dbSave(bytes: Uint8Array): Promise<boolean>;
  secretGet(): Promise<string>;
  secretSet(v: string): Promise<boolean>;
  http(req: HttpReq): Promise<RawResponse>;
  info(): Promise<{ version: string; dbPath: string; dataDir: string; secure: boolean }>;
  openDataDir(): Promise<void>;
}

const bridge: DesktopBridge | undefined = (window as unknown as { desktop?: DesktopBridge }).desktop;
export const isDesktop = !!bridge;

// Capacitor detection
const isCapacitor = typeof window !== 'undefined' && !!(window as unknown as { Capacitor?: unknown }).Capacitor;

// ---------- IndexedDB (مرورگر) ----------
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('subman', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbGet(key: string): Promise<Uint8Array | null> {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const r = db.transaction('kv').objectStore('kv').get(key);
    r.onsuccess = () => resolve((r.result as Uint8Array) ?? null);
    r.onerror = () => reject(r.error);
  });
}
async function idbSet(key: string, val: Uint8Array): Promise<void> {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(val, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- Capacitor SQLite ----------
async function getSqlitePlugin() {
  if (!isCapacitor) throw new Error('Not running in Capacitor');
  const { SQLitePlugin } = await import('@capacitor-community/sqlite');
  return SQLitePlugin;
}

let sqliteInitialized = false;
async function ensureSqliteConnection() {
  if (sqliteInitialized) return;
  const SQLitePlugin = await getSqlitePlugin();
  await SQLitePlugin.echo({ value: 'test' });
  await SQLitePlugin.createConnection({
    database: 'subman',
    encrypted: false,
    mode: 'no-encryption',
    version: 1,
    readonly: false,
  });
  sqliteInitialized = true;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// ---------- Capacitor Keystore (via custom native module) ----------
async function getKeystoreModule() {
  if (!isCapacitor) throw new Error('Not running in Capacitor');
  const { Capacitor } = await import('@capacitor/core');
  return Capacitor.Plugins.KeystoreModule;
}

async function getPreferencesPlugin() {
  if (!isCapacitor) throw new Error('Not running in Capacitor');
  const { Preferences } = await import('@capacitor/preferences');
  return Preferences;
}

// ---------- Capacitor Filesystem ----------
async function getFilesystemPlugin() {
  if (!isCapacitor) throw new Error('Not running in Capacitor');
  const { Filesystem, FilesystemDirectory } = await import('@capacitor/filesystem');
  return { Filesystem, FilesystemDirectory };
}

export async function loadDbBytes(): Promise<Uint8Array | null> {
  if (bridge) {
    const b = await bridge.dbLoad();
    return b ? new Uint8Array(b) : null;
  }
  if (isCapacitor) {
    try {
      await ensureSqliteConnection();
      const SQLitePlugin = await getSqlitePlugin();
      const result = await SQLitePlugin.export({ database: 'subman' });
      if (result && result.data) {
        return base64ToUint8Array(result.data);
      }
      return null;
    } catch {
      return null;
    }
  }
  return idbGet('db');
}

export async function saveDbBytes(bytes: Uint8Array): Promise<void> {
  if (bridge) {
    await bridge.dbSave(bytes);
    return;
  }
  if (isCapacitor) {
    try {
      await ensureSqliteConnection();
      const SQLitePlugin = await getSqlitePlugin();
      const base64 = uint8ArrayToBase64(bytes);
      await SQLitePlugin.import({ database: 'subman', sql: base64 });
      return;
    } catch (e) {
      console.error('Capacitor saveDbBytes failed', e);
      return;
    }
  }
  await idbSet('db', bytes);
}

export async function getSecret(): Promise<string> {
  if (bridge) return (await bridge.secretGet()) || '';
  if (isCapacitor) {
    try {
      const Preferences = await getPreferencesPlugin();
      const KeystoreModule = await getKeystoreModule();
      const { value } = await Preferences.get({ key: 'subman_api_key' });
      if (!value) return '';
      const { ciphertext, iv, wrappedKey } = JSON.parse(value);
      const decrypted = await KeystoreModule.decrypt({ ciphertext, iv, wrappedKey });
      return decrypted.plaintext || '';
    } catch {
      return '';
    }
  }
  return localStorage.getItem('subman_key') || '';
}

export async function setSecret(v: string): Promise<void> {
  if (bridge) {
    await bridge.secretSet(v);
    return;
  }
  if (isCapacitor) {
    try {
      const Preferences = await getPreferencesPlugin();
      const KeystoreModule = await getKeystoreModule();
      if (!v) {
        await Preferences.remove({ key: 'subman_api_key' });
        return;
      }
      const encrypted = await KeystoreModule.encrypt({ plaintext: v });
      await Preferences.set({
        key: 'subman_api_key',
        value: JSON.stringify({
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          wrappedKey: encrypted.wrappedKey,
        }),
      });
      return;
    } catch (e) {
      console.error('Capacitor setSecret failed', e);
      return;
    }
  }
  if (v) localStorage.setItem('subman_key', v);
  else localStorage.removeItem('subman_key');
}

export async function httpRequest(req: HttpReq): Promise<RawResponse> {
  if (bridge) return bridge.http(req);
  const ctrl = new AbortController();
  let timedOut = false;
  const t = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, req.timeout);
  try {
    const res = await fetch(req.url, { method: req.method, headers: req.headers, body: req.body, signal: ctrl.signal });
    const text = await res.text();
    return { status: res.status, text };
  } catch (e) {
    return { netError: e instanceof Error ? e.message : String(e), timeout: timedOut };
  } finally {
    clearTimeout(t);
  }
}

export async function platformInfo() {
  if (bridge) return bridge.info();
  if (isCapacitor) {
    try {
      const { Capacitor } = await import('@capacitor/core');
      const { Filesystem, FilesystemDirectory } = await import('@capacitor/filesystem');
      const dataDir = await Filesystem.getDirectory({ directory: FilesystemDirectory.Data });
      return {
        version: Capacitor.getPlatform(),
        dbPath: 'SQLite (native)',
        dataDir: dataDir.uri,
        secure: true,
      };
    } catch {
      return { version: 'android', dbPath: 'SQLite (native)', dataDir: '', secure: true };
    }
  }
  return { version: 'web', dbPath: 'IndexedDB (مرورگر)', dataDir: '', secure: false };
}

export async function openDataDir() {
  if (bridge) await bridge.openDataDir();
  if (isCapacitor) {
    return;
  }
}

export function downloadBlob(data: Blob | Uint8Array | string, filename: string, mime = 'application/octet-stream') {
  if (isCapacitor) {
    (async () => {
      try {
        const { Filesystem, FilesystemDirectory } = await import('@capacitor/filesystem');
        const uint8 = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : (data instanceof Uint8Array ? data : new TextEncoder().encode(data));
        const base64 = uint8ArrayToBase64(uint8);
        await Filesystem.writeFile({
          path: filename,
          data: base64,
          directory: FilesystemDirectory.Documents,
          recursive: true,
        });
      } catch (e) {
        console.error('Capacitor downloadBlob failed', e);
      }
    })();
    return;
  }
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
