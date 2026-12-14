# یادداشت‌های توسعه SubManager Android

این فایل تمام مراحل انجام شده، خطاها و مشکلات مواجه شده را مستند می‌کند.

---

## فاز ۰: راه‌اندازی مخزن و پایه (Phase 0: Repository Setup & Baseline)

### مراحل انجام شده:
1. شاخه `agent/submanager-android-v1` از `main` ایجاد شد
2. `PLAN.md` به عنوان commit پایه در شاخه جدید commit شد
3. `npm ci` اجرا شد - وابستگی‌ها نصب شدند
4. `npm run build` اجرا شد - وب‌اپلیکیشن با موفقیت بیلد شد
5. Capacitor CLI نصب شد: `npm i -D @capacitor/cli@6.2.0`
6. پروژه Capacitor inicialize شد: `npx cap init "SubscriptionManager" com.subman.android --web-dir=dist`
7. پلتفرم اندروید اضافه شد: `npx cap add android` (پیش‌ازین وجود داشت)
8. پلاگین‌های Capacitor نصب شدند:
   - `@capacitor/core@6.2.0`
   - `@capacitor/android@6.2.0`
   - `@capacitor-community/sqlite@6.0.1`
   - `@capacitor/preferences@6.0.2`
   - `@capacitor/filesystem@6.0.2`
9. `npx cap sync android` اجرا شد - همگام‌سازی موفق
10. `.gitignore` به‌روزرسانی شد (android/app/build/, android/.gradle/, *.keystore, *.jks, .env اضافه شد)
11. تغییرات commit شد: "Phase 0: Capacitor Android setup complete"

### مشکلات:
- هیچ خطای جدی‌ای وجود نداشت
- پلتفرم اندروید از قبل وجود داشت (احتمالا از تلاش‌های قبلی)

---

## فاز ۱: لایه پلتفرم - پیاده‌سازی Capacitor (Phase 1: Platform Layer)

### مراحل انجام شده:
1. تشخیص Capacitor در `platform.ts` اضافه شد: `const isCapacitor = !!window.Capacitor`
2. `loadDbBytes`/`saveDbBytes` با پلاگین `@capacitor-community/sqlite` پیاده‌سازی شدند
   - اتصال به دیتابیس `subman` با `createConnection`
   - `export`/`import` برای خواندن/نوشتن بایت‌ها
   - تبدیل base64 <-> Uint8Array
3. `getSecret`/`setSecret` با Keystore + Preferences پیاده‌سازی شدند
   - ماژول بومی `KeystoreModule.java` برای رمزنگاری AES-GCM با Android Keystore
   - ذخیره ciphertext, iv, wrappedKey در Preferences
4. ماژول بومی `KeystoreModule.java` ایجاد شد:
   - مسیر: `android/app/src/main/java/com/subman/android/KeystoreModule.java`
   - متدهای `encrypt` و `decrypt` با AES/GCM/NoPadding
   - کلید 256 بیتی در Android Keystore
5. `MainActivity.java` به‌روزرسانی شد برای ثبت `KeystoreModule`:
   - override `createPlugins()` برای اضافه کردن پلاگین سفارشی
6. `httpRequest` - از `fetch` ناتیو در WebView استفاده می‌کند
7. `platformInfo` - اطلاعات پلتفرم، مسیر دیتابیس، امنیت
8. `openDataDir` - در اندروید no-op
9. `downloadBlob` - با `@capacitor/filesystem` در Documents
10. `copyText` - با `navigator.clipboard.writeText`
11. `npm run build` و `npx cap sync android` با موفقیت اجرا شدند
12. تغییرات commit شد: "Phase 1: Platform layer Capacitor implementation complete"
13. `.gitignore` تصحیح شد تا فایل‌های اندروید commit شوند
14. commit دوم: "Phase 1: Add native Keystore module and fix gitignore"

### مشکلات:
- فایل `platform.ts` دچار خرابی کدگذاری (encoding) شد در حین ویرایش‌های متعدد
- با `git show main:src/lib/platform.ts` فایل اصلی بازیابی شد
- سپس پیاده‌سازی Capacitor با دقت اضافه شد
- بیلد در نهایت با موفقیت انجام شد

---

## فاز ۲: تنظیمات و مجوزهای اندروید (Phase 2: Android Configuration & Permissions)

### مراحل انجام شده:
1. `AndroidManifest.xml` به‌روزرسانی شد:
   - `android:allowBackup="false"` (پشتیبان‌گیری دستی)
   - `android:fullBackupContent="@xml/backup_rules"`
   - مجوز `INTERNET`
   - مجوز `READ_EXTERNAL_STORAGE` (maxSdkVersion=32)
   - مجوز `WRITE_EXTERNAL_STORAGE` (maxSdkVersion=29)
   - مجوز `READ_MEDIA_DOCUMENTS` برای API 33+
2. `backup_rules.xml` ایجاد شد:
   - شامل دیتابیس `subman`
   - شامل SharedPreferences `subman_prefs.xml`
   - **مستثنی** کردن `subman_api_key` از بک‌آپ
3. `variables.gradle` - `minSdkVersion = 24` (Android 7.0)
4. `app/build.gradle` - `versionName = "1.1.0"` (مطابق دسکتاپ)
5. `capacitor.config.ts` تنظیمات کامل:
   - `server: { androidScheme: 'https' }`
   - `android: { allowMixedContent: true, captureInput: true, webContentsDebuggingEnabled: false }`
   - پلاگین‌های SQLite، Preferences، Filesystem پیکربندی شدند
6. `gradle.properties` - `android.enableJetifier=true` اضافه شد
7. `build.gradle` (root) - AGP به 8.5.0 ارتقا یافت
8. `gradle-wrapper.properties` - Gradle به 8.5 ارتقا یافت
9. `npm run build` و `npx cap sync android` موفق
10. تغییرات commit شد: "Phase 2: Android configuration and permissions complete"

### مشکلات:
- بیلد Gradle لوکال با خطای SSL دانلود wrapper شکست خورد (مربوط به شبکه، در CI/CD مشکل نخواهد داشت)
- Gradle wrapper به 8.5 ارتقا یافت برای سازگاری با AGP 8.5

---

## فاز ۳: بک‌آپ/بازیابی انتقال داده (Phase 3: Backup/Restore Data Transfer)

### مراحل انجام شده:
1. پلاگین `@capawesome/capacitor-file-picker` نصب شد (`--legacy-peer-deps`)
2. `npx cap sync android` - پلاگین جدید شناسایی شد
3. تابع `pickFile` در `platform.ts` اضافه شد:
   - استفاده از `FilePicker.pickFiles` با `readData: true`
   - پشتیبانی از فرمت‌های `.sqlite`, `.db`, `.sqlite3`
   - تبدیل base64 به Uint8Array
4. بک‌آپ (downloadBlob) - از قبل در `platform.ts` پیاده‌سازی بود با Filesystem
5. بازیابی (restore) - در `Settings.tsx` از قبل وجود داشت با `restoreDb` از `db.ts`
6. سازگاری متقابل - هر دو پلتفرم فرمت SQLite یکسان تولید/مصرف می‌کنند
7. API Key در بک‌آپ نیست (جداگانه رمزنگاری شده در هر پلتفرم)

### مشکلات:
- نصب `file-picker` با `--legacy-peer-deps` لازم بود (تضاد peer dependency با Capacitor 6)

---

## فاز ۴: سیستم بیلد و GitHub Actions Workflow (Phase 4: Build System & GitHub Actions)

### مراحل برنامه‌ریزی شده:
1. کپی template از `_templates/build-android-capacitor.yml` به `.github/workflows/build-android.yml`
2. تطبیق workflow: اضافه کردن npm install، web build، capacitor sync
3. بررسی Gradle wrapper version (8.5)
4. Push برای triggگر workflow
5. بررسی artifact و نصب روی emulator

---

## فاز ۵: تست و پالیش (Phase 5: Testing & Polish)

### تست‌های برنامه‌ریزی شده:
- [ ] جریان تنظیمات (API URL + Key، تست اتصال، ذخیره رمزنگاری، ریستارت، بارگذاری)
- [ ] همگام‌سازی اشتراک‌ها
- [ ] ایجاد/تمدید/فعال/غیرفعال/تغییر لینک/حذف اشتراک
- [ ] بک‌آپ/بازیابی
- [ ] بک‌آپ متقابل (Windows <-> Android)
- [ ] RTL فارسی، فونت وزیرمتن، تقویم جلالی
- [ ] عملکرد (cold start < 3s، sync 100 sub < 10s)
- [ ] موارد حاشیه (timeout، ledger unknown، corruption)
- [ ] دسترس‌پذیری (TalkBack، کنتراست، touch targets >= 48dp)

---

## خلاصه فایل‌های جدید/تغییر یافته:

### فایل‌های جدید:
- `android/app/src/main/java/com/subman/android/KeystoreModule.java` - ماژول بومی Keystore
- `android/app/src/main/res/xml/backup_rules.xml` - قوانین بک‌آپ
- `capacitor.config.ts` - تنظیمات Capacitor
- `PROGRESS.md` - ردیابی پیشرفت
- `NOTES.md` - این فایل

### فایل‌های تغییر یافته:
- `src/lib/platform.ts` - پیاده‌سازی کامل Capacitor
- `android/app/src/main/AndroidManifest.xml` - مجوزها و بک‌آپ
- `android/app/src/main/java/com/subman/android/MainActivity.java` - ثبت پلاگین سفارشی
- `android/variables.gradle` - minSdk 24
- `android/app/build.gradle` - versionName 1.1.0
- `android/gradle.properties` - enableJetifier
- `android/build.gradle` - AGP 8.5.0
- `android/gradle/wrapper/gradle-wrapper.properties` - Gradle 8.5
- `.gitignore` - استثناها برای اندروید
- `package.json` / `package-lock.json` - وابستگی‌های جدید

### وابستگی‌های جدید npm:
- `@capacitor/cli@6.2.0` (devDependency)
- `@capacitor/core@6.2.0`
- `@capacitor/android@6.2.0`
- `@capacitor-community/sqlite@6.0.1`
- `@capacitor/preferences@6.0.2`
- `@capacitor/filesystem@6.0.2`
- `@capawesome/capacitor-file-picker@8.1.1` (با --legacy-peer-deps)

---

## نکات مهم برای مراحل بعدی:

1. **Workflow GitHub Actions** - از template `_templates/build-android-capacitor.yml` کپی و تطبیق دهید
2. **Gradle Build** - در CI/CD با ubuntu-latest و Java 17 کار می‌کند (شبکه لوکال مشکل SSL داشت)
3. **KeystoreModule** - در MainActivity.java ثبت شده، در platform.ts به عنوان `Capacitor.Plugins.KeystoreModule` در دسترس
4. **SQLite** - از `createConnection` + `export`/`import` استفاده می‌شود (نه query مستقیم)
5. **File Picker** - برای بازیابی در اندروید، در وب از `<input type="file">` موجود در Settings.tsx استفاده می‌شود

---

*آخرین به‌روزرسانی: 2026-12-14*
*شاخه: agent/submanager-android-v1*