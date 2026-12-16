import type { CapacitorConfig } from '@capacitor/cli';

/**
 * پیکربندی Capacitor برای نسخه اندروید.
 * - webDir = mobile/dist (خروجی vite.mobile.config.ts)
 * - androidScheme = https ⇒ context امن (clipboard/WebCrypto)
 * - CapacitorHttp.enabled = false ⇒ window.fetch دستکاری نمی‌شود؛ درخواست‌ها با
 *   فراخوانی صریح CapacitorHttp.request() از mobile/native/http.ts انجام می‌شوند.
 */
const config: CapacitorConfig = {
  appId: 'com.subman.android',
  appName: 'مدیریت اشتراک',
  webDir: 'mobile/dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorHttp: {
      enabled: false,
    },
  },
};

export default config;
