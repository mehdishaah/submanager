// پل بومی اندروید: پیاده‌سازی `window.desktop` (قرارداد src/lib/platform.ts).
// انتساب باید همگام و در سطح ماژول باشد؛ در فاز ۲ کامل می‌شود.
const w = window as unknown as { desktop?: unknown };
if (!w.desktop) {
  w.desktop = {
    dbLoad: async () => null,
    dbSave: async () => true,
    secretGet: async () => '',
    secretSet: async () => true,
    http: async () => ({ netError: 'native bridge not ready', timeout: false }),
    info: async () => ({ version: 'android', dbPath: '—', dataDir: '', secure: false }),
    openDataDir: async () => {},
  };
}

export {};
