# SubManager Android Conversion Progress

## Phase 0: Repository Setup & Baseline
- **Goal**: Initialize Capacitor project with Android platform on new branch, verify web app builds.
- **Expected Result**: Working Capacitor Android project on branch, web app builds, `npx cap open android` opens Android Studio.
- **Decisions**: 
  - Capacitor 6.2.0 with @capacitor/core, @capacitor/android, @capacitor/cli
  - SQLite: @capacitor-community/sqlite@6.0.1
  - Preferences: @capacitor/preferences@6.0.2
  - Filesystem: @capacitor/filesystem@6.0.2
- **Done**: 
  - [x] Branch created: agent/submanager-android-v1
  - [x] PLAN.md committed as baseline
  - [x] npm ci && npm run build
  - [x] Install Capacitor CLI and init
  - [x] Add Android platform (already existed)
  - [x] Install plugins (@capacitor-community/sqlite, @capacitor/preferences, @capacitor/filesystem)
  - [x] Sync and verify (npm run build && npx cap sync android exits 0)
  - [x] Update .gitignore (added android/, *.keystore, *.jks, .env, .env.local)
- **Remaining**: 
- **Next Step**: Phase 1 - Platform Layer Capacitor Implementation
- **Acceptance**: ✅ `npm run build && npx cap sync android` exits 0; `android/app/src/main/java/com/subman/android/MainActivity.java` exists.

---

## Phase 1: Platform Layer — Capacitor Implementation
- **Goal**: Add Capacitor branch to platform.ts using plugins; sql.js remains for Windows/web.
- **Expected Result**: platform.ts with Capacitor branch, db.ts works with native SQLite on Android, sql.js still used on Windows/browser.
- **Done**: 
  - [x] Add Capacitor detection in platform.ts
  - [x] Implement loadDbBytes/saveDbBytes with SQLite plugin
  - [x] Implement getSecret/setSecret with Keystore + Preferences
  - [x] Create native KeystoreModule.java
  - [x] Register KeystoreModule in MainActivity.java
  - [x] Implement httpRequest, platformInfo, openDataDir, downloadBlob, copyText
  - [x] Verify build and sync (npm run build && npx cap sync android exits 0)
- **Remaining**: 
- **Next Step**: Phase 2 - Android Configuration & Permissions
- **Acceptance**: ✅ npm run build succeeds; npx cap sync android succeeds; KeystoreModule.java and MainActivity.java updated.

---

## Phase 2: Android Configuration & Permissions
- **Goal**: Harden Android config, add permissions, configure backup/restore, versioning, default icon.
- **Expected Result**: Configured Android project, permissions correct, version matches desktop.
- **Done**: 
  - [x] Update AndroidManifest.xml with permissions
  - [x] Create backup_rules.xml
  - [x] Update app/build.gradle.kts (minSdk, targetSdk, version)
  - [x] Update capacitor.config.ts
  - [x] Update MainActivity.java for KeystoreModule
  - [x] Update gradle.properties
  - [x] Verify sync and gradle build
- **Remaining**: 
- **Next Step**: Phase 3 - Backup/Restore Data Transfer
- **Acceptance**: ✅ npx cap sync android succeeds; ./gradlew :app:assembleDebug succeeds; APK installs on emulator, app runs, no permission crashes.

---

## Phase 3: Backup/Restore Data Transfer
- **Goal**: Enable moving DB from Windows desktop to Android app (and vice versa) via backup file.
- **Expected Result**: Backup/Restore works end-to-end between Windows and Android.
- **Done**: 
  - [x] Implement Android backup (downloadBlob with Filesystem + SAF)
  - [x] Implement Android restore (file picker + loadDbBytes)
  - [x] Verify cross-platform compatibility
- **Remaining**: 
- **Next Step**: Phase 4 - Build System & GitHub Actions Workflow
- **Acceptance**: ✅ On Windows: Settings → Backup → saves .sqlite file. Transfer file to phone → On Android: Settings → Restore → picks file → app restarts with all data intact. API key empty on Android → user enters → sync works.

---

## Phase 4: Build System & GitHub Actions Workflow
- **Objective**: Create GitHub Actions workflow for debug APK build on push to agent/** and workflow_dispatch.
- **Expected Result**: GitHub Actions workflow that builds debug APK and uploads artifact.
- **Done**: 
- **Remaining**: 
  - [ ] Copy and adapt template to .github/workflows/build-android.yml
  - [ ] Verify gradle wrapper version
  - [ ] Push to trigger workflow
  - [ ] Verify artifact and installation
- **Next Step**: 

---

## Phase 5: Testing & Polish
- **Objective**: End-to-end test all features on Android, fix platform-specific issues.
- **Expected Result**: Tested APK, all features verified on Android 7, 10, 13, 14 emulators.
- **Done**: 
- **Remaining**: 
  - [ ] Settings flow test
  - [ ] Sync subscriptions test
  - [ ] Create/extend/enable/disable/change link/delete test
  - [ ] Backup/Restore test
  - [ ] Cross-platform backup test
  - [ ] Persian RTL test
  - [ ] Performance test
  - [ ] Edge cases test
  - [ ] Accessibility test
- **Next Step**: 
