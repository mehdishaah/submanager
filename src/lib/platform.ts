// لایه انتزاعی پلتفرم: نسخه دسکتاپ (Electron) از فایل و حافظه امن ویندوز استفاده می‌کند
// و نسخه مرورگر (برای پیش‌نمایش) از IndexedDB / localStorage.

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

export async function loadDbBytes(): Promise<Uint8Array | null> {
  if (bridge) {
    const b = await bridge.dbLoad();
    return b ? new Uint8Array(b) : null;
  }
  return idbGet('db');
}
export async function saveDbBytes(bytes: Uint8Array): Promise<void> {
  if (bridge) {
    await bridge.dbSave(bytes);
    return;
  }
  await idbSet('db', bytes);
}

export async function getSecret(): Promise<string> {
  if (bridge) return (await bridge.secretGet()) || '';
  return localStorage.getItem('subman_key') || '';
}
export async function setSecret(v: string): Promise<void> {
  if (bridge) {
    await bridge.secretSet(v);
    return;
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
  return { version: 'web', dbPath: 'IndexedDB (مرورگر)', dataDir: '', secure: false };
}
export async function openDataDir() {
  if (bridge) await bridge.openDataDir();
}

export function downloadBlob(data: Blob | Uint8Array | string, filename: string, mime = 'application/octet-stream') {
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
