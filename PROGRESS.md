# PROGRESS — نسخه اندروید SubManager

> **قاعده:** این فایل فقط **append** می‌شود؛ هیچ بخش قبلی بازنویسی یا حذف نشود.
> قبل از شروع هر کار، یک خط `IN PROGRESS` بنویس؛ بعد از سبز شدن پذیرش، همان مورد را `DONE` کن.
> مرجع کامل کار: `PLAN.md`.

- **شاخه:** `agent/submanager-android-v2`
- **شروع:** 2026-12-16 · Node v26.13.1 · npm 11.20.0 (قاعده ۱۱: Node ≥ 20 → OK)
- **وضعیت کلی:** فاز ۰ در حال اجرا

---

## وضعیت فازها

- [ ] فاز ۰ — پایه و شاخه (baseline commit)
- [ ] فاز ۱ — زنجیره بیلد + اسکلت اپ (Capacitor 7, vite.mobile, android/, workflow)
- [ ] فاز ۲ — لایه بومی (bridge/http/secure/files) + صفحه اتصال API
- [ ] فاز ۳ — پوسته نهایی (TopBar/TabBar/Back/flush) + داشبورد
- [ ] فاز ۴ — فهرست اشتراک‌ها (فیلتر/جست‌وجو/صفحه‌بندی/به‌روزرسانی/نامشخص‌ها)
- [ ] فاز ۵ — جزئیات اشتراک + شیت‌های عملیات + سوابق + QR
- [ ] فاز ۶ — ساخت اشتراک (+ نتیجه و QR)
- [ ] فاز ۷ — پلن‌ها + تنظیمات کامل (حساب/پشتیبان/بازیابی/لاگ)
- [ ] فاز ۸ — ذخیره امن کلید (SecureKey + Android Keystore)
- [ ] فاز ۹ — پالایش، آیکون/اسپلش، مستندات، REPORT

---

## گزارش قدم‌به‌قدم (append only)

<!-- قالب هر ورودی:
### [فاز N] عنوان کار — IN PROGRESS
- تاریخ/ساعت:
- فایل‌های touched:
- دستور اجراشده:
- نتیجه:

### [فاز N] عنوان کار — DONE
- خروجی واقعی دستور پذیرش:
- کامیت:
- انحراف از پلن (اگر بود): 
-->

### [فاز 0] پایه و شاخه — DONE
- تاریخ: 2026-12-16
- دستور: `git switch -c agent/submanager-android-v2` (از `main`)
- فایل‌های add‌شده: `PLAN.md`, `PROGRESS.md`, `CLINE_PROMPT.md` (فقط همین سه مسیر)
- خروجی واقعی پذیرش:
  - `git branch --show-current` → `agent/submanager-android-v2`
  - `git log --oneline -1` → `Baseline: android plan and progress`
  - `git status --porcelain` → فقط `.github/` و `مستندات.html` (untrackedهای قبلی)
- کامیت: `Baseline: android plan and progress`
- انحراف از پلن: هیچ.

### [فاز 1] زنجیره بیلد و اسکلت — DONE
- تاریخ: 2026-12-16
- نسخه‌های نصب‌شده (همه pin شده، بدون `^`): `@capacitor/core@7.6.11`, `@capacitor/android@7.6.11`, `@capacitor/cli@7.6.11` (dev), `@capacitor/app@7.1.2`, `@capacitor/filesystem@7.1.9`, `@capacitor/share@7.0.4`
- `npm ci` بدون خطا (128 بسته). هشدار npm 11 درباره `esbuild postinstall` (allowScripts) — بیلد سالم بود، نیازی به approve نبود.
- فایل‌های جدید: `capacitor.config.ts`, `vite.mobile.config.ts`, `tsconfig.mobile.json`, `mobile/{index.html,styles.css,main.tsx,start.tsx,native/bridge.ts}`, `android/` (اسکافولد Capacitor 7)، `.github/workflows/build-android.yml`
- تنظیمات ۴.۸ اعمال شد: minSdk 24 / applicationId `com.subman.android` / versionName `2.0.0` / `allowBackup=false` / `usesCleartextTraffic=true` / `windowSoftInputMode=adjustResize` / `colors.xml` (لانچ `#0F172A`) / آیکون تطبیقی وکتور Zap روی گرادیان نیلی-بنفش / `drawable/launch_bg.xml`
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → EXIT=0
  - `npm run build:mobile` → EXIT=0 · `mobile/dist/index.html` = True
  - `npx cap sync android` → EXIT=0 (۳ پلاگین شناسایی شد، بدون خطا)
  - `npm run build` (دسکتاپ) → EXIT=0
  - `git ls-files android/gradle/wrapper/gradle-wrapper.jar` → `android/gradle/wrapper/gradle-wrapper.jar` (خروجی غیرخالی ✓)
  - `git status --porcelain | findstr "app/build/"` → خالی (هیچ فایل بیلدی ترک نشد؛ `android/app/build/.npmkeep` هم با قاعده `build/` در `.gitignore` نادیده می‌ماند)
  - کلاس Tailwind تنها-موبایل در CSS تولیدشده: regex `\.min-h-\[100dvh\]` در `mobile/dist/index.html` → 1 مورد ✓ (پس `@source "../mobile";` کار می‌کند)
  - `git diff --stat main -- src desktop index.html vite.config.ts tsconfig.json` → خالی ✓
- کامیت: `Phase 1: build chain, mobile shell, android scaffold`
- انحراف از پلن: `mobile/native/bridge.ts` در این فاز فقط یک پل موقت (no-op) است تا ترتیب importها از اول درست باشد؛ پیاده‌سازی واقعی در فاز ۲.
- تست‌نشده: بیلد Gradle/APK (SDK نصب نیست — طبق پلن جزو محدوده این سیستم نیست).

### [فاز 2] لایه بومی و صفحه اتصال — DONE
- تاریخ: 2026-12-16
- فایل‌های جدید: `mobile/native/http.ts`, `mobile/native/secure.ts`, `mobile/native/files.ts`, `mobile/native/bridge.ts` (پیاده‌سازی کامل `window.desktop`), `mobile/screens/SettingsScreen.tsx` (کارت اتصال + اطلاعات حساب)
- به‌روزرسانی: `mobile/start.tsx` (AppProvider + پوسته موقت ۴ تب)
- نکات پیاده‌سازی:
  - انتساب `window.desktop` کاملاً همگام و در سطح ماژول است؛ `bridge.ts` هیچ import زمان‌اجرایی از `src/` ندارد (فقط `import type`).
  - IndexedDB با همان نام `subman` و store `kv` مثل مسیر مرورگر؛ خطای ذخیره با `setPersistErrorHandler` به UI می‌رسد.
  - `secure.ts` با `registerPlugin('SecureKey')` + fallback کامل به localStorage و مهاجرت خودکار کلید (فاز ۸ فقط سمت جاوا را اضافه می‌کند).
  - `files.ts`: `Filesystem.writeFile(Directory.Cache)` + `Share.share({files:[uri]})` — بدون مجوز ذخیره‌سازی.
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → EXIT=0
  - `npm run build:mobile` → EXIT=0 · `mobile/dist/index.html` = 1,398.61 kB
  - رشته‌ی `CapacitorHttp` در `mobile/dist/index.html` → پیدا شد (IndexOf=9033) ✓
  - `grep -rn "window.desktop" mobile/` → فقط یک مورد، در `mobile/native/bridge.ts` ✓
  - ترتیب ماژول‌ها در باندل (اثبات اجرای پل قبل از platform.ts): `dbSave failed`(bridge)=10913 < `AbortController`(platform)=68539 < `Bearer `(api)=220275 < `CREATE TABLE`(db)=1197133 < `AppProvider missing`(AppContext)=1204510 ✓
  - `npm run build` (دسکتاپ) → EXIT=0 · `npx cap sync android` → EXIT=0
- کامیت: `Phase 2: native bridge and api settings screen`
- انحراف از پلن: `copyText` به‌جای import از `src/lib/platform` مستقل در `files.ts` نوشته شد تا bridge هیچ وابستگی زمان‌اجرایی به src نداشته باشد.
- تست‌نشده: تست دستی «تست اتصال» با کلید واقعی روی گوشی (در انتظار APK — طبق بخش ۷.۲).

### [فاز 3] پوسته نهایی و داشبورد — DONE
- تاریخ: 2026-12-16
- فایل‌های جدید: `mobile/ui/TopBar.tsx`, `mobile/ui/TabBar.tsx`, `mobile/ui/Screen.tsx`, `mobile/ui/Fab.tsx`, `mobile/native/app.ts`, `mobile/screens/DashboardScreen.tsx`, `mobile/screens/parts/{MiniStat,StatGrid,PeriodChips,EmptyNotice}.tsx`
- بازنویسی `mobile/start.tsx`: پوسته نهایی (TopBar + بدنه + TabBar + Fab) با `AppProvider`
- دکمه Back اندروید: `native/app.ts` یک استک هندلر دارد (`pushBackHandler` برای شیت‌ها + `setBaseBackHandler` پوسته). ترتیب: شیت باز → جزئیات → بازگشت به داشبورد → خروج (`App.exitApp`). قبل از خروج `flushPersist()` صدا زده می‌شود. رویدادهای `pause` و `appStateChange` هم flush می‌کنند.
- داشبورد: همه‌ی کارت‌ها/آمار/نمودار/بازه/هشدارها + دکمه به‌روزرسانی با درصد و «توقف» + فهرست نزدیک به پایان؛ اعداد فقط از `currentTotals`/`periodStats`/`buildBuckets` (بدون فرمول جدید)؛ کامپوننت‌های `Stat`, `Card`, `Alert`, `Badge`, `Button`, `Progress` از `src/components/ui` و `SalesChart`/`PeriodPicker` از `src/components/common` بدون تغییر استفاده می‌شوند.
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → TC_EXIT=0
  - `npm run build:mobile` → BUILD_EXIT=0 · `mobile/dist/index.html` = 1,461.81 kB
  - `grep "fetch(" mobile/screens mobile/ui` → خالی ✓ (هیچ درخواست شبکه‌ای دستی در UI)
  - `grep "Modal" mobile/**/*.tsx` → خالی ✓ (هیچ Modal دسکتاپی در صفحات موبایل استفاده نشده)
  - `npx cap sync android` → SYNC_EXIT=0 · `npm run build` → DESKTOP_BUILD_EXIT=0
- کامیت: `Phase 3: mobile shell and dashboard`
- انحراف از پلن: `PeriodChips.tsx` یک بسته‌بندی نازک حول همان `PeriodPicker` مشترک است (برای اسکرول افقی نوار بازه در صفحه باریک) — کامپوننت اصلی استفاده و تغییرنشده می‌ماند. تأییدیه‌های `confirm` در AppProvider از `Modal` مشترک دسکتاپ استفاده می‌کنند (کد src قابل تغییر نیست)؛ فقط صفحه‌های موبایل Modal اختصاصی ندارند.

### [فاز 4] فهرست اشتراک‌ها — DONE
- تاریخ: 2026-12-16
- فایل‌های جدید: `mobile/screens/SubscriptionsScreen.tsx`, `mobile/screens/parts/ServiceCard.tsx`, `mobile/screens/parts/PendingBox.tsx` + اتصال در `mobile/start.tsx`
- امکانات: جست‌وجو (username/مشتری/توضیح/پلن)، ۸ فیلتر با شمارنده، بازه زمانی، صفحه‌بندی ۵۰تایی، به‌روزرسانی کامل با درصد و «توقف»، جمع‌های پایین صفحه، حالت خالی، «یافت نشد در API»، جعبه‌ی «ساخت نامشخص» (بررسی/اتصال/انصراف)
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → TC_EXIT=0
  - `npm run build:mobile` → BUILD_EXIT=0 · `mobile/dist/index.html` = 1,476.78 kB
  - `npx cap sync android` → SYNC_EXIT=0
  - مقایسه‌ی برنامه‌ای منطق فیلتر: استخراج شرط‌های `match()` از `src/pages/Subscriptions.tsx` و `mobile/screens/SubscriptionsScreen.tsx` → `identical=true` ✓
  - فهرست «حذف‌شده‌ها» در `ServiceCard` فیلد «برگشت:» (refund) را نشان می‌دهد و در جمع‌های پایین، «برگشت به کیف پول» محاسبه می‌شود ✓
- کامیت: `Phase 4: subscriptions list`
- انحراف از پلن: جمع‌های پایین به‌صورت کارت انتهای فهرست (نه نوار چسبان) پیاده شد تا با Fab و نوار پایین تلاقی نکند؛ محتوا و اعداد همان است.

### [فاز 5] جزئیات اشتراک، شیت‌های عملیات، سوابق، QR — DONE
- تاریخ: 2026-12-16
- فایل‌های جدید: `mobile/ui/Sheet.tsx` (شیت پایین با ثبت هندلر Back)، `mobile/screens/ServiceDetailScreen.tsx`، `mobile/screens/parts/{ActionSheet,LedgerList,MobileQr,EditForm}.tsx` + اتصال در `mobile/start.tsx`
- جزئیات: دریافت زنده با `refreshOne` در باز کردن، QR + ساب‌لینک + کپی، کپی کانفیگ‌های تکی، کارت مصرف + نوار، ۶ فیلد اطلاعاتی، فرم ویرایش محلی با «محاسبه خودکار» و منبع هزینه، سوابق عملیات (بازشو)، شش عملیات در شیت.
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → TC_EXIT=0 · `npm run build:mobile` → BUILD_EXIT=0 (1,524.15 kB) · `npx cap sync android` → SYNC_EXIT=0
  - بررسی برنامه‌ای اتصال شش عملیات به `src/lib/ops.ts`: `upgradeSize=used | upgradeTime=used | renewService=used | deleteService=used | changeSubLink=used | setServiceStatus=used | verifyService=used` ✓
  - هیچ درخواست HTTP دستی در UI: `manual-http=false` (بدون `fetch(`/`httpRequest`/`api(` در ActionSheet) ✓
  - متن تأیید مالی قبل از تغییر مبلغ: `confirm-before-patch=true` در `EditForm` ✓
- کامیت: `Phase 5: service detail and operations`
- انحراف از پلن: صفحه‌ی جزئیات به‌صورت تمام‌صفحه (`fixed inset-0 z-[35]`) باز می‌شود و شیت‌ها با z-40 و Modal تأیید مشترک با z-50 روی آن می‌آیند (ترتیب لایه‌ها آگاهانه انتخاب شد).

### [فاز 6] ساخت اشتراک — DONE
- تاریخ: 2026-12-16
- فایل جدید: `mobile/screens/CreateSubscriptionScreen.tsx` + اتصال در `mobile/start.tsx` (وقتی `createOpen` از AppContext روشن شود)
- امکانات: تب پولی/تست، انتخاب پلن یا «سفارشی»، حجم/مدت با محدودیت‌های `me`، قیمت فروش، هزینه و سود آنی، هشدار کمبود موجودی، مشتری/توضیح، دیالوگ تأیید مالی، نتیجه موفق با QR/ساب‌لینک/کپی/خلاصه، نتیجه نامشخص → «رفتن به بررسی وضعیت» (تب اشتراک‌ها)
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → TC_EXIT=0 · `npm run build:mobile` → BUILD_EXIT=0 (1,540.60 kB) · `npx cap sync android` → SYNC_EXIT=0
  - هزینه با `costFor(pricing, gig, day)` محاسبه می‌شود → `costFor=true` ✓
  - هیچ درخواست شبکه‌ای در صفحه به‌جز `create` (که در ops.ts است) وجود ندارد → `apiCalls=false` ✓
  - `refreshMe` فقط در صورت نبود `me` صدا زده می‌شود → `refreshMeOnlyIfNoMe=true` ✓
- کامیت: `Phase 6: create subscription screen`
- انحراف از پلن: صفحه به‌صورت تمام‌صفحه (نه Modal) است؛ متن تأیید مالیِ `confirm` به‌صورت رشته‌ی ساده (نه ReactNode) است چون `ConfirmOpts.body` هر دو را می‌پذیرد و Modal مشترک آن را رندر می‌کند.

### [فاز 7] پلن‌ها + تنظیمات کامل — DONE
- تاریخ: 2026-12-16
- فایل‌های جدید/تغییر: `mobile/screens/PlansScreen.tsx` (جدید)، `mobile/screens/SettingsScreen.tsx` (کامل شد)، `mobile/native/files.ts` (+`bytesToBase64` و `textToBase64`)، `mobile/start.tsx` (اتصال PlansScreen)
- پلن‌ها: ساخت/ویرایش/حذف (با تأیید)، اعتبارسنجی بر اساس `me`، نمایش هزینه ساخت و سود هر پلن، حالت خالی، شیت پایین برای فرم
- تنظیمات: کارت اتصال (از فاز ۲)، سه بلوک اطلاعات حساب (کیف پول/قیمت‌ها، محدودیت‌های ساخت، اشتراک تست)، کارت پایگاه داده با مسیر ذخیره + پشتیبان‌گیری (`Filesystem` + `Share`) + بازیابی از `input[type=file]` با تأیید، گزارش رویدادها در شیت (مشاهده/ذخیره فایل/پاک کردن با تأیید)، نسخه نرم‌افزار
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → TC_EXIT=0 · `npm run build:mobile` → BUILD_EXIT=0 (1,555.65 kB) · `npx cap sync android` → SYNC_EXIT=0 · `npm run build` → DESKTOP=0
  - نام فایل پشتیبان با پسوند `.sqlite` و تاریخ‌دار: regex `subman-backup-${...}.sqlite` → `sqlite-name=true` ✓
  - `restoreDb` فقط پس از تأیید: `confirm-before-restore=true` ✓
- کامیت: `Phase 7: plans and full settings`
- تست‌نشده: رفتار واقعی `Share`/`Filesystem` و `<input type=file>` داخل WebView (نیازمند گوشی — بند ۹ چک‌لیست ۷.۲). در صورت شکست بازیابی، fallback پلن: پلاگین `@capawesome/capacitor-file-picker` هم‌نسخه ۷.

### [فاز 8] ذخیره امن کلید (SecureKey + Android Keystore) — DONE
- تاریخ: 2026-12-16
- فایل‌های جدید/تغییر: `android/app/src/main/java/com/subman/android/SecureKeyPlugin.java` (جدید)، `android/app/src/main/java/com/subman/android/MainActivity.java` (ثبت پلاگین قبل از `super.onCreate`)
- جزئیات پلاگین: `@CapacitorPlugin(name = "SecureKey")` با متدهای `get/set/remove/isAvailable`؛ AES/GCM/NoPadding با کلید ۲۵۶ بیتی در `AndroidKeyStore` (alias `subman_api_key`)، IV تصادفی ۱۲ بایتی + ciphertext به‌صورت base64 در SharedPreferences خصوصی (`subman_secure`)، tag 128 بیتی. اگر کلید Keystore از دست برود (نصب مجدد) مقدار پاک می‌شود و رشته خالی برمی‌گردد.
- سمت JS: `mobile/native/secure.ts` از فاز ۲ آماده است (registerPlugin + fallback localStorage + مهاجرت خودکار).
- خروجی واقعی پذیرش:
  - `npm run typecheck:mobile` → TC=0 · `npm run build:mobile` → BUILD=0 (1,555.65 kB) · `npx cap sync android` → SYNC=0
  - `grep -n "registerPlugin" android/app/src/main/java/com/subman/android/MainActivity.java` → خط 12: `registerPlugin(SecureKeyPlugin.class);` ✓
  - کد جاوا کاملاً ASCII است (`non-ascii-chars=0`) تا در بیلد CI با locale غیر UTF-8 خطا ندهد ✓
- کامیت: `Phase 8: secure key plugin`
- تست‌نشده/ریسک: کامپایل واقعی جاوا روی این سیستم انجام نشد (بدون JDK/SDK). اگر بیلد CI به‌دلیل این فایل شکست خورد، طبق پلن فایل جاوا و ثبت آن حذف شود و fallback localStorage فعال بماند.

### [فاز 9] پالایش و تحویل — DONE
- تاریخ: 2026-12-16
- کارها: حذف شاخه‌ی مرده‌ی صفحه‌ی placeholder در `mobile/start.tsx` (همه‌ی ۴ تب صفحه‌ی واقعی دارند)، آیکون/اسپلش تیره و نسخه‌ی `2.0.0` (از فاز ۱)، متن‌های فارسی نهایی و حالت‌های خالی/خطا، `dvh` و `safe-area` و ناحیه لمس ۴۴px (در `styles.css` و کامپوننت‌ها)، `ANDROID.md` و `REPORT.md`
- خروجی واقعی پذیرش (بخش ۷.۱ پلن، اجراشده در همین لحظه):
  - `npm run typecheck:mobile` → `typecheck_mobile=0`
  - `npm run build:mobile` → `build_mobile=0` · `dist/index.html 1,555.55 kB`
  - `npx cap sync android` → `cap_sync=0` · «Sync finished in 0.254s»
  - `npm run build` (دسکتاپ) → `build_desktop=0`
  - `git diff --stat main -- src desktop index.html vite.config.ts tsconfig.json` → خالی ✓
  - `git log --oneline main..HEAD` → ۹ کامیت (Baseline + فازهای ۱ تا ۸) پیش از این کامیت؛ با کامیت همین فاز مجموعاً ۱۰ ✓
  - فایل‌های بیلد ترک‌شده در گیت (`app/build/`, `assets/public`, `.gradle/`) → خالی ✓
- کامیت: `Phase 9: polish, docs and report`
- انحراف از پلن: هیچ (فقط مستندات و پالایش).
- تست‌نشده: بیلد APK/Gradle و اجرای روی گوشی (خارج از محدوده این سیستم طبق پلن ۷.۱).

### وضعیت پایانی (خلاصه)
- همه‌ی فازهای ۰ تا ۹ انجام و کامیت شد. پذیرش محلی در هر فاز اجرا و ثبت شد.
- مجموع کامیت‌ها روی شاخه: 10 (Baseline + ۹ فاز).
- `main` دست‌نخورده؛ هیچ push/merge انجام نشد؛ فایل‌های untracked قبلی (`مستندات.html`, `.github/workflows/build-windows.yml`) نه add شدند نه تغییر کردند.

