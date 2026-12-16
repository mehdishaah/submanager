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

