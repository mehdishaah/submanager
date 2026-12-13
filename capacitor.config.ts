import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.subman.android',
  appName: 'SubscriptionManager',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: { allowMixedContent: true, captureInput: true, webContentsDebuggingEnabled: false },
  plugins: {
    SQLite: { databaseName: 'subman', androidDatabaseImplementation: 'capacitor' },
    Preferences: { group: 'subman_prefs' },
    Filesystem: { iosDocumentPath: 'DOCUMENTS' },
  },
};

export default config;
