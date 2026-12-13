# SubManager Android Conversion Plan

## 1. Overview

Convert the existing **SubManager** Windows desktop application (React + TypeScript + Tailwind + Electron + SQLite/WASM) to an **Android app** with **APK output via GitHub Actions**.

The app manages VPN subscription sales via a wholesale REST API. Key features: dashboard, subscriptions CRUD, plans management, settings with encrypted API key storage, SQLite database for offline data, financial ledger, backup/restore.

**Current stack**: React 19, TypeScript, Tailwind CSS 4, Vite, sql.js (WASM), Electron 33, electron-builder.

**Target stack**: Same React/TypeScript/Tailwind web app wrapped with **Capacitor 6** for Android, using Capacitor plugins for native SQLite, Secure Storage, Filesystem, and HTTP.

**Why Capacitor**: The app already has a platform abstraction layer (`src/lib/platform.ts`) that supports both Electron (desktop) and browser (IndexedDB/localStorage). Capacitor runs the web app in a native Android WebView and provides native plugins — minimal code changes, maximum reuse.

---

## 2. Requirements

### Functional (must preserve all existing features)
- Dashboard with stats, charts, recent subscriptions
- Subscriptions: list (paginated sync from API), detail view with QR, create (custom/plan-based), extend (size/time/renew), enable/disable, change link, delete with refund tracking
- Plans: CRUD (name, GB, days, price, note)
- Settings: API URL + 32-char key (encrypted storage), connection test, auto-fetch pricing/limits from `me`, backup/restore DB (excluding API key), view DB path, open data dir
- Financial ledger: create/extend/delete entries with cost/sale/refund, status tracking (success/failed/unknown), resolve unknown after network recovery
- Persian RTL UI, Vazirmatn font bundled, Jalali calendar
- Offline-first: all data in local SQLite, sync on demand

### Non-functional
- **APK output**: debug APK via GitHub Actions on every push to `agent/**` branches and `workflow_dispatch`
- **Minimum SDK**: API 24 (Android 7.0), **Target SDK**: 34+
- **Architecture**: arm64-v8a + armeabi-v7a (universal APK) or split APKs
- **Permissions**: INTERNET, (optional) READ/WRITE_EXTERNAL_STORAGE for backup/restore (use MediaStore/SAF on Android 10+)
- **No CORS issues**: Capacitor's native HTTP or WebView handles API calls directly
- **Secure storage**: Android Keystore-backed encryption for API key (not plaintext in SharedPreferences)
- **SQLite**: Real file-based SQLite (not WASM) via Capacitor plugin — better performance, no WASM size overhead
- **Build reproducibility**: Pin all versions, cache Gradle/npm, upload artifact with predictable name

### Out of scope
- iOS build (separate effort)
- Push notifications / background sync
- Biometric unlock for app entry
- Multiple API accounts
- **Release signing** (Phase 5 removed — debug APK only)

---

## 3. Feasibility Assessment

| Aspect | Assessment |
|--------|------------|
| **UI reuse** | ✅ 100% — React web app runs unchanged in Capacitor WebView |
| **Platform layer** | ✅ Already abstracts Electron vs browser; need one new implementation for Capacitor plugins |
| **SQLite** | ✅ `@capacitor-community/sqlite` provides native SQLite with same async API pattern |
| **Secure storage** | ✅ `@capacitor/preferences` + custom Keystore encryption, or `@capacitor-community/keystore` |
| **Filesystem** | ✅ `@capacitor/filesystem` for backup/restore (SAF picker for Android 10+) |
| **HTTP** | ✅ Native fetch works in WebView; Capacitor `Http` plugin optional for advanced cert pinning |
| **Build on GitHub Actions** | ✅ Ubuntu runners with Java 17 + Android SDK + Gradle; template exists in `_templates/build-android-capacitor.yml` |
| **Effort** | Medium — ~5-6 focused phases, mostly config + plugin wiring, minimal UI changes |
| **Risk** | Low — Capacitor is mature, plugins well-maintained, web app already tested in browser |

**Key assumption**: The existing `platform.ts` abstraction can be extended with a Capacitor implementation **without changing callers**. All callers use `loadDbBytes`, `saveDbBytes`, `getSecret`, `setSecret`, `httpRequest`, `platformInfo`, `openDataDir`, `downloadBlob`, `copyText` — these map 1:1 to Capacitor plugins.

---

## 4. Technology Selection

| Category | Choice | Version (pinned) | Reason |
|----------|--------|------------------|--------|
| **Web framework** | React + TypeScript + Vite | (existing) | No change |
| **Styling** | Tailwind CSS 4 | (existing) | No change |
| **Mobile wrapper** | **Capacitor** | `@capacitor/core@6.2.0`, `@capacitor/cli@6.2.0`, `@capacitor/android@6.2.0` | Official, maintained by Ionic, zero-config WebView, plugin ecosystem |
| **SQLite** | `@capacitor-community/sqlite` | `6.0.1` | Native SQLite, supports encryption, migrations, JSON export/import, works on Android 7+ |
| **Secure storage** | `@capacitor/preferences` + **custom Keystore wrapper** | `@capacitor/preferences@6.0.2` | Preferences uses SharedPreferences; we'll add a tiny native module for Android Keystore encryption (AES-GCM key wrapped by Keystore). Alternative: `@capacitor-community/keystore` but less maintained. |
| **Filesystem** | `@capacitor/filesystem` | `6.0.2` | Handles SAF/Scoped Storage, backup/restore to Documents/Downloads |
| **HTTP** | Native `fetch` in WebView | — | No CORS in WebView; Capacitor `Http` plugin (`@capacitor-community/http@6.0.1`) optional for certificate pinning if needed later |
| **Build** | Gradle 8.5 + AGP 8.5 + Java 17 | Template pins | Stable, compatible with Capacitor 6 |
| **GitHub Actions** | `ubuntu-latest` + `actions/setup-java@v4` (temurin@17) + `gradle/actions/setup-gradle@v4` | Template | Free, fast, caches Gradle/npm |

**Versions verified** (2025-01): Capacitor 6.2, `@capacitor-community/sqlite` 6.0, AGP 8.5, Gradle 8.5, Java 17.

**Template note**: `_templates/build-android-capacitor.yml` (not `.yml.yml`) uses Java 17 + Gradle 8.5 — matches Capacitor 6 requirements.

---

## 5. Architecture

### 5.1 Component Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      Android App (APK)                      │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Capacitor WebView (Chrome)             │   │
│  │  ┌─────────────────────────────────────────────┐   │   │
│  │  │        React App (unchanged)                │   │   │
│  │  │  Pages: Dashboard, Subscriptions, Plans,    │   │   │
│  │  │  Settings, Components, Hooks, Context       │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  │  ┌─────────────────────────────────────────────┐   │   │
│  │  │    src/lib/platform.ts (Capacitor impl)     │   │   │
│  │  │  loadDbBytes / saveDbBytes → SQLite plugin  │   │   │
│  │  │  getSecret / setSecret → Keystore + Prefs   │   │   │
│  │  │  httpRequest → native fetch                 │   │   │
│  │  │  platformInfo / openDataDir / downloadBlob  │   │   │
│  │  │  copyText → Clipboard API                   │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   SQLite    │  │  Preferences│  │    Filesystem       │  │
│  │  (plugin)   │  │  (plugin)   │  │    (plugin)         │  │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘  │
│         │                │                     │             │
│         ▼                ▼                     ▼             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Android System (Native)                │   │
│  │  - SQLite DB file (app private dir)                 │   │
│  │  - Android Keystore (AES-GCM key for API key)       │   │
│  │  - SharedPreferences (encrypted blob)               │   │
│  │  - Documents/Downloads (SAF picker for backup)      │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 Data Flow

1. **App start** → Capacitor `App` plugin `addListener('appRestoredResult')` → initialize platform layer → `openDb()` loads SQLite via plugin
2. **Settings save** → `setSecret(key)` → encrypt with Keystore-wrapped AES key → store ciphertext+IV in Preferences
3. **Settings load** → `getSecret()` → read from Preferences → decrypt with Keystore → return plaintext
4. **API call** → `httpRequest()` → `fetch(url, {method, headers, body})` → native WebView network stack (no CORS)
5. **DB persist** → `saveDbBytes()` → SQLite plugin `saveToStore()` (background, batched 500ms debounce like current)
6. **Backup** → `downloadBlob()` → Filesystem `writeFile` to `DOCUMENTS`/`DOWNLOADS` → SAF picker for user-chosen location
7. **Restore** → Filesystem `pickFile` → read → `restoreDb(bytes)` → re-init sql.js

### 5.3 Database Schema

**Unchanged** — same SQLite schema (`settings`, `plans`, `services`, `ledger`, `pending_creates`, `logs`). The `@capacitor-community/sqlite` plugin opens the same file format. **sql.js (WASM) is NOT removed** — it remains for Windows/browser builds. Capacitor branch uses native SQLite; Electron/browser branches keep using sql.js.

### 5.4 Configuration & Secrets

- `capacitor.config.ts`: appId `com.subman.android`, appName `SubscriptionManager`, webDir `dist`, server.androidScheme `https` (for secure cookies if needed)
- **No secrets in code/repo**. API key encrypted at rest via Keystore. `.env.example` documents `VITE_API_BASE_URL` (optional default).
- Keystore: auto-generated on first run, backed by Android Keystore (hardware-backed if available).

### 5.5 Error Handling & Logging

- Platform layer wraps all plugin calls in try/catch → returns same error shape as Electron impl (`{ netError, timeout }`, `null` for missing DB, `false` for failed save)
- Logger (`src/lib/logger.ts`) unchanged — writes to SQLite `logs` table
- Global error boundary in React for render errors
- Network errors: retry with exponential backoff in `api.ts` (already implemented)

---

## 6. Project Structure

All changes happen **inside the existing `submanager` repo** on branch `agent/submanager-android-v1`. The `android/` folder is generated by Capacitor.

```
submanager/                              ← existing repo root
├── .github/
│   └── workflows/
│       └── build-android.yml            ← new (from _templates/build-android-capacitor.yml)
├── android/                             ← generated by `npx cap add android` (gitignored)
│   ├── app/
│   │   ├── src/main/
│   │   │   ├── AndroidManifest.xml
│   │   │   ├── java/com/subman/android/
│   │   │   │   ├── MainActivity.java
│   │   │   │   └── KeystoreModule.java    ← new (native Keystore encryption)
│   │   │   └── res/
│   │   └── build.gradle.kts
│   ├── build.gradle.kts
│   ├── settings.gradle.kts
│   └── gradle.properties
├── src/                                 ← existing React source (shared)
│   ├── lib/
│   │   ├── platform.ts                  ← extended with Capacitor branch (additive only)
│   │   ├── db.ts                        ← unchanged (uses platform.loadDbBytes/saveDbBytes)
│   │   └── ...                          ← all other lib files unchanged
│   ├── pages/, components/, store/, utils/
│   └── main.tsx, App.tsx, index.css
├── dist/                                ← Vite build output (webDir for Capacitor, gitignored)
├── capacitor.config.ts                  ← new
├── package.json                         ← updated with Capacitor deps + scripts (additive)
├── vite.config.ts                       ← unchanged
├── tsconfig.json
├── .gitignore                           ← updated (add android/, dist/, *.keystore)
├── README.md                            ← updated with Android build instructions
└── PLAN.md                              ← this file
```

**Key constraint**: No changes to `desktop/`, Electron config, or existing web/browser behavior. Capacitor is purely additive.

---

## 7. Roadmap (Phases)

Each phase: objective, tasks, dependencies, expected output, **acceptance criteria** (executable check).

### Phase 0: Repository Setup & Baseline (CONFIRMED)
- **Objective**: Initialize Capacitor project with Android platform on new branch, verify web app builds.
- **Tasks**:
  1. `cd C:\workspace\submanager`
  2. `git switch -c agent/submanager-android-v1` (from `main`)
  3. `npm ci` → `npm run build` → verify `dist/index.html` exists.
  4. `npm i -D @capacitor/cli@6.2.0` → `npx cap init com.subman.android SubscriptionManager --web-dir=dist`.
  5. `npm i @capacitor/core@6.2.0 @capacitor/android@6.2.0`.
  6. `npx cap add android` → verify `android/` folder created.
  7. `npm i @capacitor-community/sqlite@6.0.1 @capacitor/preferences@6.0.2 @capacitor/filesystem@6.0.2`.
  8. Sync: `npx cap sync android`.
  9. Update `.gitignore` (add `android/`, `dist/`, `*.keystore`, `.env`).
  10. Commit baseline on `agent/submanager-android-v1`.
- **Output**: Working Capacitor Android project on branch, web app builds, `npx cap open android` opens Android Studio.
- **Acceptance**: `npm run build && npx cap sync android` exits 0; `android/app/src/main/java/com/subman/android/MainActivity.java` exists.

### Phase 1: Platform Layer — Capacitor Implementation (CONFIRMED)
- **Objective**: Add Capacitor branch to `platform.ts` using plugins; **sql.js remains for Windows/web**.
- **Tasks**:
  1. In `src/lib/platform.ts`, add Capacitor detection: `const isCapacitor = !!window.Capacitor;`.
  2. Implement `loadDbBytes`/`saveDbBytes` using `@capacitor-community/sqlite` (Capacitor branch only):
     - `await SQLitePlugin.echo({value: 'test'})` to verify plugin.
     - `await SQLitePlugin.createConnection({database: 'subman', encrypted: false, mode: 'no-encryption', version: 1, readonly: false})`.
     - `loadDbBytes`: `await SQLitePlugin.export({database: 'subman'})` → returns base64 → convert to Uint8Array.
     - `saveDbBytes`: `await SQLitePlugin.import({database: 'subman', sql: base64String})`.
  3. Implement `getSecret`/`setSecret` (Capacitor branch):
     - `setSecret`: Generate random AES-256-GCM key (if not exists) → wrap with Android Keystore (via custom native module) → encrypt API key → store `{ciphertext, iv, wrappedKey}` in `@capacitor/preferences` (key: `subman_api_key`).
     - `getSecret`: Read from Preferences → unwrap key via Keystore → decrypt → return plaintext.
     - **Native module**: Create `android/app/src/main/java/com/subman/android/KeystoreModule.java` + register in `MainActivity.java` via `CapacitorPlugin`. Expose `encrypt(plaintext)` / `decrypt(ciphertext, iv, wrappedKey)`.
  4. `httpRequest`: Use native `fetch` (works in WebView). Keep timeout/AbortController logic.
  5. `platformInfo`: Return `{version: Capacitor.getPlatform(), dbPath: 'SQLite (native)', dataDir: Filesystem.getDirectory({directory: FilesystemDirectory.Data}).uri, secure: true}`.
  6. `openDataDir`: Not applicable on Android; no-op or show toast.
  7. `downloadBlob`: Use `@capacitor/filesystem` `writeFile({path, data: base64, directory: FilesystemDirectory.Documents, recursive: true})` + SAF picker for user-chosen location.
  8. `copyText`: Use `navigator.clipboard.writeText` (works in WebView).
  9. **Do NOT remove `sql.js` import from `db.ts`** — `db.ts` stays unchanged, uses `platform.loadDbBytes/saveDbBytes` which now route to correct implementation per platform.
  10. Update `package.json`: add `@capacitor-community/sqlite` types (additive only).
- **Output**: `platform.ts` with Capacitor branch, `db.ts` works with native SQLite on Android, sql.js still used on Windows/browser.
- **Acceptance**:
  - `npm run build` succeeds (no TypeScript errors).
  - `npx cap sync android` succeeds.
  - In Android Studio, run on emulator: app loads, Settings → "Test Connection" works, DB persists across restarts, API key encrypted in Preferences (verify via `adb shell run-as com.subman.android cat shared_prefs/...`).
  - **Windows desktop build still works** (`desktop\build-windows.bat`).

### Phase 2: Android Configuration & Permissions (CONFIRMED)
- **Objective**: Harden Android config, add permissions, configure backup/restore, versioning, default icon.
- **Tasks**:
  1. `android/app/src/main/AndroidManifest.xml`:
     - Add `<uses-permission android:name="android.permission.INTERNET" />`
     - Add `<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />`
     - Add `<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />`
     - For Android 13+ (API 33): `<uses-permission android:name="android.permission.READ_MEDIA_DOCUMENTS" />`
     - `android:allowBackup="false"` (we handle backup manually), `android:fullBackupContent="@xml/backup_rules"` (optional).
  2. `android/app/src/main/res/xml/backup_rules.xml`: Exclude API key preferences, include SQLite DB.
  3. `android/app/build.gradle.kts`:
     - `minSdk = 24`, `targetSdk = 34`, `compileSdk = 34`
     - `versionCode = 1`, `versionName = "1.1.0"` (match desktop)
     - `namespace = "com.subman.android"`
     - Signing config: debug keystore auto-generated.
  4. `capacitor.config.ts`:
     ```ts
     import { CapacitorConfig } from '@capacitor/cli';
     export default {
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
     } satisfies CapacitorConfig;
     ```
  5. Update `MainActivity.java` to register `KeystoreModule` plugin.
  6. Add `android/gradle.properties`: `android.useAndroidX=true`, `android.enableJetifier=true`.
  7. **Icon**: Use Capacitor default icon (adaptive icon generated from `icon.png` in `android/app/src/main/res/`). No custom icon needed.
- **Output**: Configured Android project, permissions correct, version matches desktop.
- **Acceptance**:
  - `npx cap sync android` succeeds.
  - `./gradlew :app:assembleDebug` in `android/` succeeds (run via GitHub Actions in Phase 4).
  - APK installs on emulator, app runs, no permission crashes.

### Phase 3: Backup/Restore Data Transfer (NEW — laptop ↔ phone)
- **Objective**: Enable moving DB from Windows desktop to Android app (and vice versa) via backup file.
- **Tasks**:
  1. **Desktop (Settings → Backup)**: Already exports `subman.sqlite` (sql.js bytes) to user-chosen folder via `downloadBlob` (saves file).
  2. **Android (Settings → Backup)**: Implement `downloadBlob` using `@capacitor/filesystem` + SAF picker → saves `subman.sqlite` to `Downloads/` or user-picked location.
  3. **Android (Settings → Restore)**: Implement file picker (`@capacitor/filesystem` pick via SAF) → read file → `platform.loadDbBytes` (Capacitor branch) → `restoreDb(bytes)` in `db.ts` (already exists).
  4. **Cross-platform compatibility**: Both platforms produce/consume identical SQLite file format (sql.js bytes = native SQLite bytes). Verified by: export on Windows → transfer to phone → restore on Android → data intact.
  5. **API key**: NOT included in backup (encrypted separately per platform). User re-enters API key on new device.
- **Output**: Backup/Restore works end-to-end between Windows and Android.
- **Acceptance**:
  - On Windows: Settings → Backup → saves `.sqlite` file.
  - Transfer file to phone (USB, cloud, share).
  - On Android: Settings → Restore → picks file → app restarts with all subscriptions, plans, ledger intact.
  - API key empty on Android → user enters → sync works.

### Phase 4: Build System & GitHub Actions Workflow (CONFIRMED)
- **Objective**: Create GitHub Actions workflow for debug APK build on push to `agent/**` and `workflow_dispatch`.
- **Tasks**:
  1. Copy `_templates/build-android-capacitor.yml` → `.github/workflows/build-android.yml`.
  2. Adapt workflow (add npm install, web build, capacitor sync):
     ```yaml
     name: Build Android APK
     on:
       push:
         branches: ['agent/**']
       workflow_dispatch:
     jobs:
       build:
         runs-on: ubuntu-latest
         steps:
           - uses: actions/checkout@v4
           - uses: actions/setup-node@v4
             with:
               node-version: '20'
               cache: npm
           - uses: actions/setup-java@v4
             with:
               distribution: temurin
               java-version: '17'
           - uses: gradle/actions/setup-gradle@v4
           - name: Install npm deps
             run: npm ci
           - name: Build web app
             run: npm run build
           - name: Capacitor sync
             run: npx cap sync android
           - name: Build debug APK
             run: |
               cd android
               chmod +x gradlew
               ./gradlew assembleDebug
           - uses: actions/upload-artifact@v4
             with:
               name: app-debug-apk
               path: android/app/build/outputs/apk/debug/*.apk
     ```
  3. Ensure `android/gradle/wrapper/gradle-wrapper.properties` uses Gradle 8.5 (`distributionUrl=https\://services.gradle.org/distributions/gradle-8.5-bin.zip`).
  4. Commit workflow on `agent/submanager-android-v1`.
- **Output**: GitHub Actions workflow that builds debug APK and uploads artifact.
- **Acceptance**:
  - Push to `agent/submanager-android-v1` triggers workflow.
  - Workflow completes in < 10 min.
  - Artifact `app-debug-apk` contains `app-debug.apk`.
  - Download artifact, install on emulator: `adb install app-debug.apk` → app launches.

### Phase 5: Testing & Polish (CONFIRMED)
- **Objective**: End-to-end test all features on Android, fix platform-specific issues.
- **Tasks**:
  1. **Settings flow**: Enter API URL + key → "Test Connection" → saves encrypted → restart app → key loads decrypted.
  2. **Sync subscriptions**: "به‌روزرسانی" → paginated `clients` + `info` → DB populates → UI updates.
  3. **Create subscription**: Plan-based + custom → `create` API → ledger entry with cost/sale → appears in list.
  4. **Extend/Enable/Disable/Change link/Delete**: Each operation → API call → ledger update → UI reflects.
  5. **Backup/Restore**: Settings → "Backup" → saves `.sqlite` file to Downloads → uninstall/reinstall → "Restore" → picks file → data restored (API key NOT restored, user re-enters).
  6. **Cross-platform backup**: Export on Windows → transfer → restore on Android → verify data intact.
  7. **Persian RTL**: Verify layout, fonts, Jalali calendar, numbers.
  8. **Performance**: Cold start < 3s, sync 100 subscriptions < 10s, DB persist non-blocking.
  9. **Edge cases**: Network timeout → unknown ledger → "بررسی وضعیت" resolves; API key corruption → graceful fallback; DB corruption → auto-recover from `.bak`.
  10. **Accessibility**: TalkBack labels, contrast, touch targets ≥ 48dp.
- **Output**: Tested APK, all features verified on Android 7, 10, 13, 14 emulators.
- **Acceptance**:
  - Manual test checklist (above) passes on 2+ Android versions.
  - No crashes in `adb logcat` during normal flows.
  - APK size < 50 MB (debug).

---

## 8. Testing Strategy

| Level | Tool | Command | Coverage |
|-------|------|---------|----------|
| **Unit** | Vitest | `npm run test` (add if missing) | `jalali.ts`, `pricing.ts`, `period.ts`, `format.ts`, `platform.ts` (mock plugins) |
| **Integration** | Vitest + `@capacitor/cli` mock | `npm run test:integration` | `db.ts` (mock SQLite plugin), `api.ts` (mock fetch), `ops.ts` |
| **E2E (Desktop)** | Playwright | `npm run test:e2e` | Existing Electron tests (unchanged) |
| **E2E (Android)** | Manual + ADB | Checklist in Phase 5 | Full user flows on emulator/device |
| **Build** | GitHub Actions | Workflow run | APK builds, installs, launches |

**Test commands to add to `package.json`** (additive):
```json
"scripts": {
  "test": "vitest run",
  "test:watch": "vitest",
  "build": "vite build",
  "cap:sync": "npx cap sync android",
  "android:build": "cd android && ./gradlew assembleDebug",
  "android:open": "npx cap open android"
}
```

**Acceptance criteria per phase** (from Roadmap) are the executable checks.

---

## 9. Risks & Dependencies

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| `@capacitor-community/sqlite` API differs from sql.js | Medium | High | Prototype `loadDbBytes`/`saveDbBytes` in Phase 1 first; if incompatible, use plugin's `query` API directly in `db.ts` (more changes). |
| Android Keystore not available on old devices (API < 23) | Low | Medium | `minSdk=24` guarantees Keystore. Fallback: AES key in Preferences (less secure) — log warning. |
| Scoped Storage breaks backup/restore on Android 10+ | Medium | Medium | Use `@capacitor/filesystem` with `FilesystemDirectory.Documents` + SAF picker (`DocumentFile`). Test on API 29, 30, 33. |
| Capacitor 6 plugin incompatibility | Low | High | Pin exact versions; test `npx cap sync` after each dep add. |
| GitHub Actions build timeout (> 10 min) | Low | Medium | Cache `node_modules`, `~/.gradle`, `~/.npm`; split web build + Android build if needed. |
| WebView version differences (Android 7 vs 14) | Medium | Low | Use `@capacitor/browser` for external links; test CSS Grid/Flex on old WebView (Chrome 60+). Vazirmatn font loaded locally — no issue. |
| SQL.js WASM removal breaks `db.ts` | N/A | N/A | **sql.js NOT removed** — `db.ts` unchanged, platform layer routes to correct implementation. |

---

## 10. Cline Handoff (PLAN.md)

This file **is** the PLAN.md for Cline. Saved at `C:\workspace\submanager\PLAN.md`.

### Constraints for Cline (must follow)

- **Git**: Local only. Work on branch `agent/submanager-android-v1` (already created from `main`). Commit after each phase. Never push, merge, or touch `main`. `.gitignore` updated before first commit (secrets, `.env`, `node_modules/`, `android/`, `dist/`, `*.keystore`, `*.jks`).
- **Dependencies**: Use only listed stack and versions. Do not add/change deps without asking.
- **Architecture**: Follow the platform layer pattern. **Do not rewrite UI or business logic**. Do not modify `desktop/`, Electron config, or existing web/browser behavior.
- **PROGRESS.md**: Update after every phase (append only). Mark phase done only when acceptance checks pass.
- **Secrets**: No API keys, keystore passwords, or tokens in code/commits. Use `.env.example` for names only.
- **Build**: GitHub Actions workflow from `_templates/build-android-capacitor.yml`, adapted. Triggers: `push` to `agent/**` + `workflow_dispatch`. Upload artifact `app-debug-apk`.
- **Verification**: Never mark phase done without running the acceptance command and seeing success.

### Decisions Summary

| Decision | Status |
|----------|--------|
| Mobile wrapper: Capacitor 6 | CONFIRMED |
| SQLite: @capacitor-community/sqlite 6.0 | CONFIRMED |
| Secure storage: Preferences + custom Keystore native module | CONFIRMED |
| Filesystem: @capacitor/filesystem + SAF picker | CONFIRMED |
| HTTP: Native fetch in WebView | CONFIRMED |
| Min SDK 24, Target SDK 34 | CONFIRMED |
| GitHub Actions: ubuntu-latest, Java 17, Gradle 8.5 | CONFIRMED |
| Release signing | REMOVED (debug only) |
| Icon | Default Capacitor adaptive icon |
| Package name | `com.subman.android` |
| Branch | `agent/submanager-android-v1` (on existing repo) |
| sql.js | KEPT for Windows/web; Capacitor branch uses native SQLite |

---

## Appendix: Key File Changes Summary

| File | Change |
|------|--------|
| `package.json` | Add Capacitor deps (additive), add scripts |
| `vite.config.ts` | Unchanged |
| `capacitor.config.ts` | New — Capacitor config |
| `src/lib/platform.ts` | Add Capacitor branch (additive only) |
| `src/lib/db.ts` | Unchanged (uses platform abstraction) |
| `android/app/src/main/java/com/subman/android/KeystoreModule.java` | New — native Keystore encryption |
| `android/app/src/main/java/com/subman/android/MainActivity.java` | Register KeystoreModule plugin |
| `android/app/src/main/AndroidManifest.xml` | Add permissions |
| `android/app/build.gradle.kts` | Version, minSdk/targetSdk |
| `.github/workflows/build-android.yml` | New — from `_templates/build-android-capacitor.yml` |
| `.gitignore` | Add android/, dist/, *.keystore |
| `README.md` | Add Android build/run instructions |

---

*Generated: 2025-01-15 | Model: Assistant | Project: submanager (branch agent/submanager-android-v1)*

---

**GitHub connection status**: ✅ `submanager` repo is connected to GitHub at `https://github.com/mehdishaah/submanager.git` (origin, fetch/push).