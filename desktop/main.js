// پردازه اصلی Electron: پنجره، ذخیره‌سازی SQLite، ذخیره امن کلید و ارتباط شبکه (بدون محدودیت CORS)
const { app, BrowserWindow, ipcMain, safeStorage, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let win;
const dataDir = () => app.getPath('userData');
const dbFile = () => path.join(dataDir(), 'subman.sqlite');
const secretFile = () => path.join(dataDir(), 'api-key.bin');
let backedUpThisSession = false;

function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 680,
    title: 'مدیریت اشتراک',
    backgroundColor: '#f3f5fa',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

app.whenReady().then(() => {
  fs.mkdirSync(dataDir(), { recursive: true });
  createWindow();
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});
app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});
app.on('window-all-closed', () => app.quit());

// ───────── پایگاه داده (فایل SQLite) ─────────
ipcMain.handle('db:load', () => {
  try {
    return fs.existsSync(dbFile()) ? fs.readFileSync(dbFile()) : null;
  } catch (e) {
    console.error('db load failed', e.message);
    return null;
  }
});
ipcMain.handle('db:save', (_e, bytes) => {
  try {
    const buf = Buffer.from(bytes);
    if (!backedUpThisSession && fs.existsSync(dbFile())) {
      fs.copyFileSync(dbFile(), dbFile() + '.bak'); // یک نسخه خودکار در هر بار اجرا
      backedUpThisSession = true;
    }
    const tmp = dbFile() + '.tmp';
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, dbFile()); // نوشتن اتمیک؛ در قطع برق فایل خراب نمی‌شود
    return true;
  } catch (e) {
    console.error('db save failed', e.message);
    return false;
  }
});

// ───────── کلید API (رمزنگاری‌شده با DPAPI ویندوز) ─────────
ipcMain.handle('secret:get', () => {
  try {
    if (!fs.existsSync(secretFile())) return '';
    const raw = fs.readFileSync(secretFile());
    return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : '';
  } catch {
    return '';
  }
});
ipcMain.handle('secret:set', (_e, value) => {
  try {
    if (!value) {
      if (fs.existsSync(secretFile())) fs.unlinkSync(secretFile());
      return true;
    }
    if (!safeStorage.isEncryptionAvailable()) return false;
    fs.writeFileSync(secretFile(), safeStorage.encryptString(String(value)));
    return true;
  } catch {
    return false;
  }
});

// ───────── درخواست HTTP به API ─────────
ipcMain.handle('http:request', async (_e, req) => {
  const ctrl = new AbortController();
  let timedOut = false;
  const t = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, Math.min(Number(req.timeout) || 60000, 180000));
  try {
    if (!/^https?:\/\//i.test(req.url)) return { netError: 'invalid url', timeout: false };
    const res = await fetch(req.url, { method: req.method, headers: req.headers, body: req.body, signal: ctrl.signal });
    const text = await res.text();
    return { status: res.status, text };
  } catch (e) {
    return { netError: e && e.message ? e.message : String(e), timeout: timedOut };
  } finally {
    clearTimeout(t);
  }
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  dbPath: dbFile(),
  dataDir: dataDir(),
  secure: safeStorage.isEncryptionAvailable(),
}));
ipcMain.handle('app:openDataDir', () => shell.openPath(dataDir()));
