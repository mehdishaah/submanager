# REPORT — نسخه اندروید SubManager

- **شاخه:** `agent/submanager-android-v2` (از `main`؛ `main` دست‌نخورده)
- **تعداد کامیت‌ها:** 9 (Baseline + فازهای ۱ تا ۸ + فاز ۹)
- **تاریخ:** 2026-12-16
- **وضعیت:** کد کامل است و همه‌ی دستورهای پذیرش محلی سبز هستند. ساخت APK وابسته به GitHub Actions است و روی این سیستم اجرا نشده.

---

## ۱. چه ساخته شد

یک اپ اندروید کامل (Capacitor 7 + همان React/Tailwind موجود) با **همان امکانات نسخه ویندوز** و چیدمان موبایل:

| بخش | وضعیت |
|---|---|
| اتصال API (آدرس/کلید/تست/ذخیره) | ✅ با `CapacitorHttp` (بدون CORS) |
| داشبورد (موجودی، شمارنده‌ها، فروش/سود/بازه، نمودار، نزدیک به پایان، هشدارها، به‌روزرسانی کامل با درصد و توقف) | ✅ اعداد فقط از `src/lib/stats.ts` |
| اشتراک‌ها (جست‌وجو، ۸ فیلتر با شمارنده، بازه، صفحه‌بندی، جمع‌ها، حذف‌شده‌ها + برگشت، جعبه ساخت نامشخص) | ✅ منطق فیلتر عیناً برابر دسکتاپ |
| جزئیات اشتراک (اطلاعات زنده، QR، ساب‌لینک، کپی، مصرف، ۶ فیلد، فرم ویرایش با محاسبه خودکار، سوابق) | ✅ |
| ۶ عملیات (افزایش حجم/مدت، تمدید، فعال/غیرفعال، تغییر لینک، حذف) با اعتبارسنجی/هزینه تخمینی/بررسی وضعیت | ✅ همه از `src/lib/ops.ts` |
| ساخت اشتراک (پولی/تست، پلن/سفارشی، هزینه و سود آنی، تأیید مالی، نتیجه با QR، نتیجه نامشخص) | ✅ |
| پلن‌ها (ساخت/ویرایش/حذف با اعتبارسنجی `me`) | ✅ |
| تنظیمات (سه بلوک اطلاعات حساب، پشتیبان/بازیابی، لاگ‌ها، نسخه، مسیر DB) | ✅ |
| پایداری (flush در پس‌زمینه/خروج، ذخیره در IndexedDB) | ✅ |
| Back اندروید (شیت → جزئیات → داشبورد → خروج) | ✅ |
| کلید API رمزنگاری‌شده (AES/GCM + AndroidKeyStore) | ✅ با fallback |
| آیکون/اسپلش تیره + نسخه 2.0.0 | ✅ |

### فایل‌های جدید (خلاصه)

```
capacitor.config.ts · vite.mobile.config.ts · tsconfig.mobile.json
mobile/  index.html · main.tsx · start.tsx · styles.css
         native/{bridge,http,secure,files,app}.ts
         ui/{TopBar,TabBar,Screen,Sheet,Fab}.tsx
         screens/{Dashboard,Subscriptions,ServiceDetail,CreateSubscription,Plans,Settings}Screen.tsx
         screens/parts/{ServiceCard,PendingBox,ActionSheet,LedgerList,MobileQr,EditForm,MiniStat,StatGrid,PeriodChips,EmptyNotice}.tsx
android/ (اسکافولد Capacitor 7 + آیکون/اسپلش/مانیفست + SecureKeyPlugin.java)
.github/workflows/build-android.yml · ANDROID.md · REPORT.md
```

`package.json` فقط افزایشی: ۵ وابستگی Capacitor + دو اسکریپت `build:mobile` و `typecheck:mobile`.
**هیچ فایلی از `src/**`, `desktop/**`, `index.html`, `vite.config.ts`, `tsconfig.json`, `README.md` تغییر نکرده است.**

## ۲. معماری کلیدی (چرا کار می‌کند)

`src/lib/platform.ts` پل `window.desktop` را در **سطح ماژول** می‌خواند. `mobile/native/bridge.ts` یک پیاده‌سازی کامل از همان اینترفیس را **همگام و بلافاصله** روی `window.desktop` می‌گذارد و `mobile/main.tsx` آن را به‌عنوان **اولین import** بارگذاری می‌کند (بدون `await`، بدون `import()` داینامیک — چون `viteSingleFile` گزینه‌ی `inlineDynamicImports` را روشن می‌کند).

- DB: `sql.js` + IndexedDB (`subman`/`kv`) — همان کد تست‌شده‌ی دسکتاپ
- HTTP: `CapacitorHttp.request()` با `connectTimeout=20s` و `readTimeout=min(timeout,180s)`؛ رفتار `{netError,timeout}` حفظ شده تا عملیات مالی «نامشخص» درست تشخیص داده شود
- کلید: `SecureKey` (AES/GCM/256-bit در Keystore) با fallback و مهاجرت خودکار از localStorage

## ۳. چگونه بیلد/نصب می‌شود

- **APK:** push شاخه روی GitHub → Actions → workflow `build-android` (یا Run workflow) → Artifact `submanager-apk` → `submanager-v2.0.0-debug.apk`
- **نصب/امضا/عیب‌یابی:** `ANDROID.md`
- بیلد Gradle محلی لازم نیست (و روی این سیستم انجام نشد).

## ۴. چه چیزی تست شد (خروجی واقعی)

| دستور | نتیجه |
|---|---|
| `npm run typecheck:mobile` | exit 0 |
| `npm run build:mobile` | exit 0 · `mobile/dist/index.html` = 1,555.55 kB (تک‌فایل، فونت/wasm داخل) |
| `npx cap sync android` | exit 0 · ۳ پلاگین (`app`, `filesystem`, `share`) شناسایی شد |
| `npm run build` (دسکتاپ) | exit 0 (1,528.95 kB) — مسیر ویندوز سالم |
| `git diff --stat main -- src desktop index.html vite.config.ts tsconfig.json` | خالی |
| Tailwind روی کلاس‌های `mobile/` | تأیید با یافتن selector `.min-h-\[100dvh\]` در CSS تولیدشده (`@source "../mobile"`) |
| ترتیب ماژول‌ها در باندل | `bridge`(10913) < `platform`(68539) < `api`(220275) < `db`(1197133) < `AppContext`(1204510) |
| `window.desktop` در کد | فقط در `mobile/native/bridge.ts` |
| `gradle-wrapper.jar` در گیت | بله (`git ls-files` غیرخالی) |
| فایل بیلد ترک‌شده در گیت | هیچ (`app/build/`, `assets/public`, `.gradle/` ترک نشده) |
| برابری منطق فیلتر اشتراک‌ها | استخراج برنامه‌ای `match()` دسکتاپ و موبایل → `identical=true` |
| شش عملیات وصل به `ops.ts` | همه `used`؛ هیچ `fetch/httpRequest/api(` دستی در شیت عملیات |
| تأیید مالی قبل از تغییر مبلغ/بازیابی | `confirm-before-patch=true` · `confirm-before-restore=true` |
| نام فایل پشتیبان | `subman-backup-YYYYMMDD-HHMM.sqlite` |

## ۵. چه چیزی تست نشد (صریح)

- **بیلد Gradle و ساخت APK:** روی این سیستم اجرا نشد (Android SDK/JDK 21 نصب نیست). بنابراین کامپایل `SecureKeyPlugin.java` و کل زنجیره‌ی AGP/Gradle فقط در CI سنجیده می‌شود.
- **اجرای اپ روی گوشی:** همه‌ی بندهای چک‌لیست ۷.۲ پلن (تست اتصال با کلید واقعی، QR، پشتیبان/بازیابی، Back، کیبورد، دوربین خواندن QR) **تست‌نشده** است.
- **رفتار واقعی `Share`/`Filesystem`/`<input type=file>` در WebView:** نیازمند دستگاه.
- **iOS:** خارج از محدوده.

## ۶. محدودیت‌ها و ریسک‌های باقی‌مانده

1. بیلد CI ممکن است به‌دلیل فایل جاوا شکست بخورد؛ در آن صورت طبق پلن، `SecureKeyPlugin.java` و یک خط ثبت آن در `MainActivity` حذف شود (اپ با fallback localStorage سالم می‌ماند).
2. اگر کش `debug.keystore` در Actions پاک شود، آپدیت روی گوشی نیاز به حذف/نصب مجدد دارد (در `ANDROID.md` آمده).
3. بازیابی از فایل اگر در WebView کار نکند: fallback مستندشده = پلاگین `@capawesome/capacitor-file-picker` هم‌نسخه ۷ (بدون `--legacy-peer-deps`).
4. دو کد UI (دسکتاپ/موبایل) نگهداری مضاعف دارد؛ منطق کسب‌وکار مشترک است و فقط لایه‌ی نمایش جدا شده (پذیرفته‌شده به‌خاطر شرط «تغییر نکردن `src`»).
5. تأییدها (`confirm`) از Modal مرکزی مشترک `AppProvider` استفاده می‌کنند (کد `src` قابل تغییر نبود)؛ بقیه‌ی تعامل‌ها شیت پایین موبایل هستند.
6. امضای Release و انتشار در Google Play انجام نشده (مسیر در `ANDROID.md`).

## ۷. گام بعدی پیشنهادی

1. push شاخه و گرفتن APK از Actions.
2. اجرای چک‌لیست ۷.۲ روی گوشی؛ گزارش خطاها برای رفع.
3. در صورت سبز بودن همه‌چیز: merge به `main` توسط مالک پروژه.
