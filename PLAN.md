# PLAN — نسخه اندروید SubManager (مدیریت اشتراک)

> این فایل، قرارداد کامل و خودبسنده برای اجرای کار است. کدنویس (Cline) به گفتگوی قبلی دسترسی ندارد؛ هر چیزی که لازم است در همین فایل نوشته شده است.
> فایل `PROGRESS.md` را همراه این فایل بخوان و بعد از هر فاز به‌روزش کن.
>
> **تغییرات نسخه ۲ پلن (مهم، قبل از شروع بخوان):**
> 1. بخش ۴.۲ اصلاح شد: نصب پل بومی باید **همگام (synchronous) در سطح ماژول** انجام شود و با `import` ایستا، نه با `import()` داینامیک. دلیل: `viteSingleFile` گزینه‌ی `inlineDynamicImports` را فعال می‌کند و ماژول داینامیک‌ایمپورت‌شده در همان لحظه‌ی بارگذاری باندل اجرا می‌شود (قبل از `await installNativeBridge()`)، که باعث می‌شود `isDesktop === false` شود و HTTP در اپ با CORS بشکند.
> 2. تأیید شد که خط `dist` در `.gitignore` ریشه، `mobile/dist` را هم نادیده می‌گیرد؛ پس نیازی به تغییر `.gitignore` نیست (بررسی: `git check-ignore -v mobile/dist/index.html`).
> 3. در فاز ۱، بررسی `git ls-files android/gradle/wrapper/gradle-wrapper.jar` **قبل از** اولین push انجام شود (علت اصلی شکست تلاش قبلی همین بود).

- **پروژه:** `C:\workspace\submanager` (مخزن گیت‌هاب: `github.com/mehdishaah/submanager` — شاخه اصلی `main`)
- **برنچ کار:** `agent/submanager-android-v2` (از `main`)
- **هدف:** ساخت یک اپ اندروید کامل، بهینه و فارسی/راست‌چین با **همان امکانات نسخه ویندوز** (Electron)، با رابط کاربری مناسب گوشی، و گرفتن خروجی APK با GitHub Actions.
- **شما فقط پلن را می‌خوانی و کد می‌نویسی؛ هیچ‌چیز را push نمی‌کنی.**

---

## ۱. خلاصه هدف (Overview)

نسخه ویندوز این پروژه (Electron + React + TypeScript + Tailwind + SQLite/sql.js) کامل کار می‌کند و در حال استفاده است. کاربر نسخه اندروید **همان نرم‌افزار** را روی گوشی خود می‌خواهد: همان داده‌ها، همان جریان‌های مالی، همان امکانات، با چیدمان موبایل.

**نتیجه نهایی مورد انتظار:** یک APK قابل نصب که با GitHub Actions ساخته می‌شود و این کارها را انجام می‌دهد:
اتصال به API فروش عمده، همگام‌سازی اشتراک‌ها، ساخت/تمدید/افزایش حجم و مدت/فعال‌سازی/تغییر لینک/حذف، حساب‌داری محلی (فروش، هزینه، سود، برگشتی)، پلن‌ها، داشبورد و نمودار فروش، QR و ساب‌لینک، پشتیبان‌گیری/بازیابی، لاگ‌های عیب‌یابی — با ذخیره‌سازی پایدار و رمزنگاری‌شده کلید API.

---

## ۲. وضعیت موجود (Facts — تأییدشده)

### ۲.۱ پشته‌ی فعلی پروژه
| بخش | فناوری |
|---|---|
| UI | React 19.2.6 + TypeScript 5.9.3 + Tailwind CSS 4.1.17 (`@tailwindcss/vite`) |
| بیلد وب | Vite 7.3.7 + `vite-plugin-singlefile` (خروجی یک فایل `dist/index.html` با CSS/JS/font/wasm داخل) |
| پوسته دسکتاپ | Electron 33 (`desktop/main.js` + `desktop/preload.js`) |
| پایگاه داده | `sql.js` 1.17 (SQLite روی WebAssembly)؛ در دسکتاپ فایل `subman.sqlite`، در مرورگر IndexedDB |
| فونت | `@fontsource-variable/vazirmatn` (داخل بسته) |
| آیکون/تاریخ | `lucide-react`، تقویم جلالی داخلی (`src/lib/jalali.ts`) |
| QR | `qrcode` |

### ۲.۲ ساختار سورس موجود
```
index.html                      نقطه ورود نسخه وب/دسکتاپ (دست نزن)
vite.config.ts                  کانفیگ بیلد دسکتاپ/web (دست نزن)
tsconfig.json                   شامل src/ (دست نزن)
package.json                    وابستگی‌ها + اسکریپت‌ها (فقط افزایشی)
.gitignore                      فعلی: node_modules, dist, desktop/app, desktop/release, desktop/node_modules
src/main.tsx                    mount نسخه دسکتاپ (دست نزن)
src/App.tsx                     پوسته دسکتاپ: سایدبار + صفحه‌ها (دست نزن)
src/index.css                   Tailwind + توکن‌های theme + فونت + اسکرول‌بار (دست نزن)
src/components/ui.tsx           Button/Card/Badge/Field/Input/Select/Textarea/NumberInput/Modal/Progress/Spinner/EmptyState/Alert/Stat
src/components/common.tsx       StatusBadge, QrPanel, PeriodPicker, SalesChart
src/components/ServiceDetail.tsx  (504 خط) جزئیات + ویرایش + عملیات + سوابق
src/components/CreateSubscription.tsx (256 خط) ساخت اشتراک + نتیجه
src/pages/Dashboard.tsx (182) · Subscriptions.tsx (286) · Plans.tsx (103) · Settings.tsx (237)
src/store/AppContext.tsx        AppProvider: آماده‌سازی DB، کلید، me، toasts، confirm modal
src/store/refresh.ts            runListSync / runFullRefresh / cancelRefresh / useRefreshState
src/lib/api.ts                  کلاینت REST + ترجمه کامل خطاها (ApiError.uncertain برای عملیات مالی)
src/lib/db.ts                   اسکیمای SQLite + همه کوئری‌ها + subscribeDb + flushPersist
src/lib/platform.ts             لایه انتزاعی پلتفرم (Electron ↔ مرورگر)  ← کلید کار ما
src/lib/ops.ts                  ساخت/تمدید/افزایش/حذف/تغییر لینک/وضعیت + ثبت دفتر مالی
src/lib/sync.ts                 صفحه‌بندی clients + refreshAll (همزمانی ۴) + archiveMissing
src/lib/pricing.ts              کش me، costFor، autoRecordCosts، adjustCachedBalance
src/lib/stats.ts                effStatus، profitOf، periodStats، buildBuckets، currentTotals
src/lib/period.ts               getRange/inRange/CustomRange
src/lib/format.ts               num/toman/gbText/fmtDate/fmtDateTime/daysLeftText/parseNum
src/lib/logger.ts               لاگ رمزگذاری‌شده (redact) + sink روی DB
src/lib/jalali.ts               تبدیل و نام ماه‌های جلالی
desktop/                        Electron: main.js, preload.js, اسکریپت‌های bat (دست نزن)
.github/workflows/build-windows.yml  (فعلاً untracked در شاخه main)
مستندات.html                    مستندات وب‌سرویس (untracked؛ مرجع API)
```
**بدون هیچ فریم‌ورک موبایل و بدون هیچ فایل اندرویدی در `main`.**

### ۲.۳ قرارداد کلیدی `src/lib/platform.ts` (بدون تغییر استفاده می‌شود)
```ts
interface DesktopBridge {
  dbLoad(): Promise<Uint8Array | null>;
  dbSave(bytes: Uint8Array): Promise<boolean>;
  secretGet(): Promise<string>;
  secretSet(v: string): Promise<boolean>;
  http(req: HttpReq): Promise<RawResponse>;          // {status,text} | {netError,timeout}
  info(): Promise<{ version: string; dbPath: string; dataDir: string; secure: boolean }>;
  openDataDir(): Promise<void>;
}
const bridge = (window as any).desktop;   // ← در سطح ماژول خوانده می‌شود
export const isDesktop = !!bridge;
```
- اگر `window.desktop` وجود داشته باشد، **همه‌ی** خواندن/نوشتن DB، کلید API و درخواست‌های HTTP از همین پل عبور می‌کنند.
- اگر وجود نداشته باشد: IndexedDB برای DB، `localStorage` برای کلید، `fetch` برای HTTP (که روی اندروید با CORS مشکل دارد).
- **نتیجه معماری:** با ساختن یک پیاده‌سازی اندرویدی از همین اینترفیس و گذاشتن آن روی `window.desktop` **قبل از** بارگذاری ماژول‌های برنامه، هیچ تغییری در `src/lib/platform.ts` لازم نیست. این ستون فقرات این پلن است (بخش ۴.۲).

### ۲.۴ تلاش قبلی (فقط برای اطلاع، استفاده نمی‌شود)
برنچ `agent/submanager-android-v1` تلاش قبلی است: Capacitor 6.2.0، تغییر مستقیم در `src/lib/platform.ts` (و در یک مرحله خرابی encoding)، پلاگین‌های `@capacitor-community/sqlite` و `@capawesome/capacitor-file-picker` (با `--legacy-peer-deps`)، AGP/Gradle دستکاری‌شده، و سه فایل PLAN/PROGRESS/NOTES. **آخرین بیلد CI در مرحله `./gradlew tasks` شکست خورده و هیچ APKای تولید نشده است.**
→ تصمیم: **برنچ تازه `agent/submanager-android-v2` از `main`؛ برنچ v1 دست‌نخورده می‌ماند؛ هیچ فایلی از آن کپی نمی‌شود.**

---

## ۳. الزامات (Requirements)

### ۳.۱ عملکردی — برابری کامل با نسخه ویندوز (هر آیتم قابل بررسی است)
1. **تنظیمات اتصال:** آدرس API (نرمال‌سازی خودکار `https://` و اسلش انتهایی)، کلید ۳۲ کاراکتری، «تست اتصال» (GET `me` + GET `status` با ping)، «ذخیره»، نمایش وضعیت.
2. **داشبورد:** کارت موجودی، تعداد اشتراک (طبق API)، فعال/در انتظار، منقضی، غیرفعال/اتمام حجم، مجموع مصرف فعلی؛ انتخاب بازه (امروز/هفته/ماه/همه/سفارشی جلالی)؛ آمار فروش (تعداد، مجموع فروش، هزینه، سود، حجم فروخته‌شده، مجموع روز)؛ نمودار فروش (`SalesChart`)؛ فهرست اشتراک‌های نزدیک به پایان (≤۳ روز)؛ هشدار ساخت‌های نامشخص؛ هشدار خطای اتصال؛ دکمه به‌روزرسانی کامل با درصد پیشرفت و «توقف»؛ دکمه ساخت اشتراک.
3. **اشتراک‌ها:** همگام‌سازی خودکار در ورود، دکمه «به‌روزرسانی» (فهرست + `info` همه با همزمانی ۴ و نوار پیشرفت و امکان توقف)، جست‌وجو (username/مشتری/توضیح/پلن)، ۸ فیلتر با شمارنده (همه/فعال/غیرفعال/منقضی/اتمام حجم/تست/پولی/حذف‌شده‌ها)، بازه زمانی، صفحه‌بندی، جمع‌های پایین صفحه (تعداد/فروش/هزینه/سود/برگشت یا مصرف)، نشانه‌گذاری «یافت نشد در API»، جعبه «ساخت نامشخص» با بررسی/اتصال/انصراف.
4. **جزئیات اشتراک:** دریافت زنده با `info` در باز کردن، QR + ساب‌لینک + کپی، کپی کانفیگ‌های تکی، کارت مصرف + نوار، ۶ فیلد اطلاعاتی (شروع/پایان/مدت/پلن/آخرین اتصال/آخرین برنامه)، فرم ویرایش محلی (مشتری، نوع پلن شامل پلن ثبت‌شده/سفارشی، حجم و روز سفارشی، توضیح، فروش، هزینه + «محاسبه خودکار» + منبع هزینه، تأیید هنگام تغییر مبلغ)، سود خالص، سوابق عملیات.
5. **عملیات:** افزایش حجم (با اعتبارسنجی حداقل)، افزایش مدت، تمدید (حجم/روز + هشدار صفر شدن مصرف)، فعال/غیرفعال‌سازی، تغییر لینک، حذف (با چک‌باکس «فروش صفر شود»، هشدار، نمایش مبلغ برگشتی از پاسخ API)، نمایش هزینه تخمینی و کمبود موجودی، دکمه «بررسی وضعیت» در نتیجه نامشخص، نمایش جزئیات نتیجه عملیات.
6. **ساخت اشتراک:** تب پولی/تست، انتخاب پلن یا «سفارشی»، حجم/مدت با محدودیت‌های `me`، قیمت فروش، محاسبه آنی هزینه و سود (بدون درخواست شبکه)، هشدار کمبود موجودی، نام مشتری و توضیح، دیالوگ تأیید مالی، نتیجه موفق با QR/ساب‌لینک/کپی/خلاصه، مسیر نتیجه نامشخص → رفتن به «اشتراک‌ها».
7. **پلن‌ها:** ساخت/ویرایش/حذف با اعتبارسنجی بر اساس `me`، نمایش هزینه ساخت و سود هر پلن، حالت خالی.
8. **تنظیمات:** بلوک اطلاعات حساب (کیف پول/قیمت‌ها، محدودیت‌های ساخت، وضعیت تست)، پشتیبان‌گیری (ذخیره فایل `.sqlite`)، بازیابی از فایل با تأیید، مشاهده/ذخیره/پاک‌کردن لاگ‌ها، نسخه نرم‌افزار، مسیر ذخیره‌سازی.
9. **پایداری:** DB محلی بعد از بستن/بازگشایی اپ و بعد از بسته‌شدن توسط سیستم حفظ می‌شود؛ نوشتن قبل از بک‌گراند شدن اجباری flush می‌شود.
10. **ناوبری/سیستم:** نوار پایین ۴ تب، دکمه Back اندروید (بستن شیت → بازگشت به تب داشبورد → خروج)، منطقه‌ی امن (نچ/نوار وضعیت/نوار ناوبری)، کیبورد بدون پوشاندن فیلدها.

### ۳.۲ غیرعملکردی
- **فارسی و RTL کامل**، اعداد فارسی، فونت وزیرمتن داخل برنامه (بدون اینترنت)، تقویم جلالی.
- **بهینه:** بیلد تک‌فایل، بدون لود شبکه‌ای اضافی، فهرست‌ها صفحه‌بندی/مجازی‌شده، انیمیشن سبک، بدون `any` غیرضروری.
- **امنیت:** کلید API خارج از فایل پشتیبان، در حافظه امن اندروید (Android Keystore)؛ در لاگ‌ها/خطاها هرگز چاپ نمی‌شود.
- **بدون تغییر رفتار نسخه ویندوز.** جزئیات در بخش ۵.
- **خروجی:** APK قابل نصب، ساخته‌شده با GitHub Actions (`workflow_dispatch` + push روی `agent/**`)، آپلود به‌صورت artifact.

### ۳.۳ آنچه API پشتیبانی نمی‌کند (نباید موبایل هم ادعای آن را بکند)
نام مشتری/توضیح/پلن فقط محلی؛ بدون تاریخچه مصرف؛ مبلغ فروش و هزینه اشتراک‌های قدیمی «ثبت‌نشده»؛ مبلغ برگشتی حذف فقط پس از حذف از پاسخ API. (همان قواعد نسخه دسکتاپ.)

---

## ۴. تصمیم‌های فنی و معماری

### ۴.۱ پشته اندروید — **قرارداد قطعی (CONFIRMED)**
| مورد | انتخاب | دلیل |
|---|---|---|
| پوسته | **Capacitor 7** (`@capacitor/core@7.6.11`, `@capacitor/cli@7.6.11`, `@capacitor/android@7.6.11`) | برد‌های بازی‌شده‌ترین نسخه‌ی سازگار با Node 20 موجود روی سیستم کاربر؛ Capacitor 8 نیاز به Node 22+ و Capacitor 9 نیاز به Node 24+ و AGP 9 دارد (ریسک بالا و غیرضروری) |
| JDK بیلد | **Java 21 (temurin)** | Capacitor 7 با Java 21 کامپایل می‌شود |
| AGP / Gradle | همان پیش‌فرض اسکافولد Capacitor 7 (AGP 8.7.2 / Gradle 8.11.1) — **دست نزن** | ریشه‌ی شکست تلاش قبلی، دستکاری نسخه‌ها بود |
| compileSdk / minSdk | 35 (پیش‌فرض Capacitor 7) / 24 | پوشش دستگاه‌های واقعی |
| UI | React همان نسخه‌های موجود (بدون ارتقا) + Tailwind موجود | یکسانی ظاهر با دسکتاپ |
| DB | **sql.js + IndexedDB** (همان مسیر مرورگر در `platform.ts`) — بدون پلاگین SQLite | بدون وابستگی بومی جدید، همان کد تست‌شده |
| HTTP | **`CapacitorHttp.request()`** (داخل `@capacitor/core`) | بدون CORS، با کنترل `connectTimeout`/`readTimeout` |
| کلید API | پلاگین **محلی و کوچک** `SecureKey` با Android Keystore (AES-GCM) + fallback به `localStorage` اگر پلاگین نبود | برابری امنیتی با DPAPI دسکتاپ، بدون وابستگی ثالث |
| پلاگین‌های رسمی | `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share` (نسخه ۷.x) | Back/چرخه عمر، ذخیره فایل پشتیبان، اشتراک‌گذاری فایل |
| بیلد APK | GitHub Actions (ubuntu-latest) با `assembleDebug` | بدون نیاز به نصب Android SDK روی لپ‌تاپ کاربر |

**ممنوع:** `@capacitor-community/sqlite`، `@capawesome/capacitor-file-picker`، هر پلاگین کوردووا، `--legacy-peer-deps`، `--force`، ارتقای React/Vite/Tailwind، تغییر AGP/Gradle دستی.

### ۴.۲ معماری لایه‌ی پلتفرم اندروید (مهم‌ترین بخش)
`src/lib/platform.ts` **تغییر نمی‌کند**. به‌جای آن، فایل جدید `mobile/native/bridge.ts` یک پیاده‌سازی از همان اینترفیس می‌سازد و روی `window.desktop` می‌گذارد:

```ts
// mobile/native/bridge.ts  (فقط امضاها)
export async function installNativeBridge(): Promise<void> {
  const b = {
    dbLoad: () => idbGet('db'),                        // IndexedDB (نام و store یکسان با مسیر مرورگر)
    dbSave: (bytes: Uint8Array) => idbSet('db', bytes),
    secretGet: () => secureGet(),                      // SecureKey plugin → fallback localStorage
    secretSet: (v: string) => secureSet(v),
    http: (req: HttpReq) => nativeHttp(req),           // CapacitorHttp
    info: async () => ({ version: APP_VERSION, dbPath: 'IndexedDB (داخل برنامه)', dataDir: '', secure: await secureAvailable() }),
    openDataDir: async () => {},                       // no-op در اندروید
  };
  (window as any).desktop = b;
}
```

**ترتیب راه‌اندازی اجباری (اگر رعایت نشود `isDesktop` مقدار `false` می‌گیرد و همه‌چیز خراب می‌شود):**
```ts
// mobile/native/bridge.ts  — باید بدون هیچ await در سطح ماژول باشد
import { CapacitorHttp } from '@capacitor/core';

// انتساب همگام و بلافاصله در سطح ماژول:
(window as any).desktop = {
  dbLoad: () => idbGet('db'),
  dbSave: (bytes: Uint8Array) => idbSet('db', bytes),
  secretGet: () => secureGet(),      // داخل تابع می‌تواند async باشد
  secretSet: (v: string) => secureSet(v),
  http: (req: HttpReq) => nativeHttp(req),
  info: async () => ({ version: APP_VERSION, dbPath: 'IndexedDB (داخل برنامه)', dataDir: '', secure: await secureAvailable() }),
  openDataDir: async () => {},
};
```
```ts
// mobile/main.tsx  — import ایستا و با ترتیب دقیق
import './native/bridge';   // ۱) حتماً اولین import: پل را قبل از هر چیز روی window می‌گذارد
import './styles.css';
import { start } from './start';   // ۲) این ماژول (و از آن‌جا platform.ts) بعد از bridge ارزیابی می‌شود

start();
```
`platform.ts` مقدار `window.desktop` را در **سطح ماژول** می‌خواند. ES moduleها به ترتیب declaration و به‌صورت depth-first ارزیابی می‌شوند؛ پس `bridge.ts` (که هیچ import‌ای از `src/` ندارد) اول اجرا می‌شود و `start.tsx` بعد از آن. نتیجه: `platform.ts` پل را می‌بیند.

**ممنوع:** استفاده از `await import('./start')` برای حل این ترتیب. با `viteSingleFile` گزینه‌ی `inlineDynamicImports` روشن است و بدنه‌ی ماژول داینامیک به باندل hoist می‌شود؛ یعنی **قبل** از اتمام نصب پل اجرا می‌شود و ترتیب تضمین نمی‌شود. (اگر روزی `viteSingleFile` حذف شد، import داینامیک هم قابل قبول است، ولی با پیکربندی فعلی نه.)

`installNativeBridge()` به‌صورت async هم می‌تواند وجود داشته باشد، اما فقط برای کارهای جانبی (مثل `device.ts` و warm-up) — **انتساب `window.desktop` باید همگام باشد**.

```ts
// mobile/native/http.ts
import { CapacitorHttp } from '@capacitor/core';
export async function nativeHttp(req: HttpReq): Promise<RawResponse> {
  try {
    const res = await CapacitorHttp.request({
      url: req.url, method: req.method, headers: req.headers,
      data: req.body ? safeJson(req.body) : undefined,
      connectTimeout: 20000, readTimeout: Math.min(req.timeout, 180000),
      responseType: 'text',
    });
    return { status: res.status, text: typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '') };
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    return { netError: m, timeout: /timeout|timed out/i.test(m) };
  }
}
```
نکته: `api.ts` برای درخواست‌های تغییردهنده (create/renew/upg_*/delsv/...) با دیدن `netError` حالت «نامشخص» می‌سازد؛ این رفتار باید **دست‌نخورده** بماند تا از ساخت اشتراک تکراری جلوگیری شود.

### ۴.۳ پایگاه داده و پایداری
- DB همان `subman.sqlite` بایتی در IndexedDB است؛ اسکیما و همه کوئری‌ها در `src/lib/db.ts` (بدون تغییر) اجرا می‌شوند.
- `db.ts` هر تغییر را با تأخیر ۵۰۰ms پایدار می‌کند و `flushPersist()` را export می‌کند.
- **الزام:** در `mobile/native/app.ts` روی رویدادهای `App.addListener('appStateChange')` و `'pause'` و دکمه Back (قبل از خروج) تابع `flushPersist()` صدا زده شود، وگرنه با کشته‌شدن اپ ممکن است آخرین تغییرات از دست برود.
- نوشتن با `idbSet` (transaction) انجام می‌شود؛ خطا باید در کنسول لاگ و در توست به کاربر نشان داده شود (`dbSave` مقدار `false` برمی‌گرداند).

### ۴.۴ فایل‌ها: پشتیبان‌گیری، بازیابی، QR
- **پشتیبان:** `exportDb()` → `Uint8Array` → base64 → `Filesystem.writeFile({ path, data: base64, directory: Directory.Cache })` (بدون encoding) → `Filesystem.getUri()` → `Share.share({ url, title })`. کاربر در شیت اندروید «Files/Downloads/Telegram» را انتخاب می‌کند. **هیچ مجوز ذخیره‌سازی لازم نیست.**
- **بازیابی:** `<input type="file" accept=".sqlite,.db,.sqlite3">` (Capacitor فایل‌چوزر WebView را پشتیبانی می‌کند) → `file.arrayBuffer()` → `restoreDb(bytes)` با دیالوگ تأیید. اگر روی دستگاه تست شد و کار نکرد، fallback: پلاگین `@capawesome/capacitor-file-picker` **هم‌نسخه با Capacitor 7** (بدون `--legacy-peer-deps`) و ثبت در PROGRESS.
- **QR:** `QRCode.toDataURL` → base64 → همان مسیر Filesystem+Share. (کامپوننت `QrPanel` دسکتاپ از `downloadBlob` استفاده می‌کند که در WebView کار نمی‌کند ⇒ در موبایل **کامپوننت QR اختصاصی** `mobile/screens/parts/MobileQr.tsx` نوشته شود و `QrPanel` دسکتاپ استفاده نشود.)
- **کپی:** `navigator.clipboard.writeText` + fallback به `document.execCommand('copy')` (context امن `https://localhost` است). متن‌های دسکتاپ که به دلیل `isDesktop` نامناسب‌اند («کلید با رمزنگاری ویندوز ذخیره می‌شود» و «نسخه مرورگر…») در UI موبایل تکرار نمی‌شوند.

### ۴.۵ امنیت
- کلید API فقط از طریق `SecureKey` (AES/GCM/NoPadding، کلید ۲۵۶ بیتی در AndroidKeyStore) خوانده/نوشته می‌شود؛ IV تصادفی و همراه ciphertext ذخیره می‌شود.
- کلید در فایل پشتیبان نیست؛ در `console`/لاگ/توست چاپ نمی‌شود؛ ماسک‌شده نمایش داده می‌شود.
- `android:allowBackup="false"` تا داده اپ در بک‌آپ سیستم اندروید کپی نشود (کلید Keystore روی دستگاه دیگر قابل بازگشایی نیست).
- `android:usesCleartextTraffic="true"` **فقط** برای پشتیبانی از APIهایی که HTTP هستند (آدرس را کاربر وارد می‌کند)؛ در `ANDROID.md` توضیح داده شود.

### ۴.۶ رابط کاربری موبایل — **قرارداد قطعی (CONFIRMED)**
- پوسته: `TopBar` (عنوان صفحه + چیپ موجودی + نقطه وضعیت اتصال) + `TabBar` پایین (داشبورد/اشتراک‌ها/پلن‌ها/تنظیمات) + دکمه شناور «ساخت اشتراک» در داشبورد/اشتراک‌ها.
- استفاده‌ی مجدد از کامپوننت‌های مشترک **بدون تغییر**: `src/components/ui.tsx`، `StatusBadge`, `PeriodPicker`, `SalesChart` از `src/components/common.tsx`.
- صفحات جدید در `mobile/screens/` با چیدمان کارتی/تمام‌صفحه و **شیت پایین** (`mobile/ui/Sheet.tsx`) برای عملیات، به‌جای `Modal` مرکزی دسکتاپ.
- همان توکن‌های رنگی و کلاس‌های Tailwind؛ فونت و CSS پایه از `src/index.css` ایمپورت می‌شود (بدون کپی).
- حداقل ناحیه لمس ۴۴px، `env(safe-area-inset-*)` رعایت شود، اسکرول افقی جدول/نمودار مجاز است ولی بدنه صفحه اسکرول افقی نداشته باشد.
- `100dvh` به‌جای `100vh` برای ارتفاع؛ `overscroll-behavior: none`.

### ۴.۷ ساختار فایل‌های جدید
```
capacitor.config.ts            appId com.subman.android · appName «مدیریت اشتراک» · webDir mobile/dist
                               server.androidScheme https · plugins.CapacitorHttp.enabled=false · android.allowMixedContent=false
vite.mobile.config.ts          root = mobile/ · plugins: react + tailwindcss + viteSingleFile · outDir = dist (→ mobile/dist)
                               alias @ → ../src · server.fs.allow = [ریشه مخزن]  (نمونهٔ کد در ادامهٔ همین بخش)
tsconfig.mobile.json           extends tsconfig.json · include: ["src", "mobile"] · same strict flags
mobile/
  index.html                   lang=fa dir=rtl · viewport-fit=cover · #root
  main.tsx                     import ایستا به ترتیب: './native/bridge' → './styles.css' → { start } (بخش ۴.۲)
  start.tsx                    <StrictMode><AppProvider><MobileShell/></AppProvider>
  styles.css                   @import "../src/index.css" + safe-area/100dvh/sheet/animation (بدون کپی توکن‌ها)
  native/bridge.ts             پیاده‌سازی window.desktop
  native/http.ts               CapacitorHttp adapter
  native/secure.ts             SecureKey (registerPlugin) + fallback localStorage
  native/files.ts              saveFileShare(name, bytes|base64, mime), copyText
  native/app.ts                back button, appStateChange → flushPersist, exit
  ui/TopBar.tsx · ui/TabBar.tsx · ui/Screen.tsx · ui/Sheet.tsx · ui/Fab.tsx
  screens/DashboardScreen.tsx
  screens/SubscriptionsScreen.tsx
  screens/ServiceDetailScreen.tsx
  screens/CreateSubscriptionScreen.tsx
  screens/PlansScreen.tsx
  screens/SettingsScreen.tsx
  screens/parts/ServiceCard.tsx · PendingBox.tsx · ActionSheet.tsx · LedgerList.tsx
              · MobileQr.tsx · StatGrid.tsx · MiniStat.tsx · PeriodChips.tsx · EmptyNotice.tsx
android/                       اسکافولد Capacitor 7 (commit می‌شود؛ جزئیات در ۴.۸)
.github/workflows/build-android.yml
ANDROID.md                     راهنمای نصب/بیلد/عیب‌یابی برای کاربر
PROGRESS.md · PLAN.md · REPORT.md
```
**قاعده:** هیچ صفحه‌ای از دسکتاپ (`src/pages/*`, `src/App.tsx`, `src/components/ServiceDetail.tsx`, `CreateSubscription.tsx`) تغییر نمی‌کند؛ اما **منطق کسب‌وکار** همه از `src/lib/*` و `src/store/AppContext.tsx` و `src/store/refresh.ts` استفاده می‌شود (بدون بازنویسی).

**نمونهٔ `vite.mobile.config.ts` (حتماً `root: mobile` باشد):**
```ts
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.join(repoRoot, 'mobile');

export default defineConfig({
  root: mobileRoot,
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: { '@': path.join(repoRoot, 'src') } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 4096 },
  server: { fs: { allow: [repoRoot] } },
});
```
> **چرا `root: mobile`؟** اگر root ریشهٔ مخزن بماند، Vite فایل HTML را با مسیر نسبی خودش تولید می‌کند (`dist/mobile/index.html`) و Capacitor که دنبال `webDir/index.html` می‌گردد آن را پیدا نمی‌کند. با `root: mobile` خروجی دقیقاً `mobile/dist/index.html` می‌شود.
> **توجه به `@source`:** چون `mobile/styles.css` فایل `src/index.css` را ایمپورت می‌کند، Tailwind کلاس‌های `mobile/` را هم با اسکن مخزن پیدا می‌کند؛ اگر در بیلد نهایی کلاس‌های موبایل وجود نداشتند، در ابتدای `mobile/styles.css` خط `@source "../mobile";` (نسبت به خود فایل CSS) اضافه شود.

### ۴.۸ پروژه اندروید (committed) و تنظیمات لازم
`android/` کاملاً جدید است و commit می‌شود (تا آیکون/مانیفست/امضا/نسخه قابل کنترل باشد). تغییرات لازم روی اسکافولد پیش‌فرض:
- `android/variables.gradle`: `minSdkVersion = 24`, `compileSdkVersion = 35`, `targetSdkVersion = 35`
- `android/app/build.gradle`: `applicationId "com.subman.android"`, `versionCode 1`, `versionName "2.0.0"`
- `android/app/src/main/AndroidManifest.xml`: `android:usesCleartextTraffic="true"`, `android:allowBackup="false"`, `android:windowSoftInputMode="adjustResize"`
- `android/app/src/main/res/values/styles.xml` + `colors.xml`: پس‌زمینه‌ی لانچ `#0f172a` (به‌جای اسپلش سفید پیش‌فرض)، `statusBarColor` تیره
- آیکون: `res/mipmap-anydpi-v26/ic_launcher*.xml` + `drawable/ic_launcher_foreground.xml` با وکتور **Zap** روی پس‌زمینه‌ی گرادیان بنفش-نیلی (هم‌رنگ دسکتاپ). PNGهای پیش‌فرض برای API<26 دست‌نخورده می‌مانند.
- بعد از هر `npx cap sync android` بررسی شود که فایل‌های تولیدی (`app/src/main/assets/public`, `app/build`, `.gradle`, `capacitor-cordova-android-plugins`) در گیت **ترک نمی‌شوند**؛ اگر `android/app/.gitignore` آن‌ها را پوشش نمی‌دهد، به همان فایل (جدید) اضافه شود.

### ۴.۹ GitHub Actions — `.github/workflows/build-android.yml`
```yaml
name: build-android
on:
  push:
    branches: ['agent/**']
  workflow_dispatch:

concurrency:
  group: android-${{ github.ref }}
  cancel-in-progress: true

jobs:
  apk:
    runs-on: ubuntu-latest
    timeout-minutes: 40
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: npm
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'
      - uses: gradle/actions/setup-gradle@v4
      - name: Cache debug keystore
        uses: actions/cache@v4
        with:
          path: ~/.android/debug.keystore
          key: android-debug-keystore-v1
      - name: Install dependencies
        run: npm ci --no-audit --no-fund
      - name: Build mobile web bundle
        run: npm run build:mobile
      - name: Capacitor sync
        run: npx cap sync android
      - name: Ensure gradle wrapper jar
        run: test -f android/gradle/wrapper/gradle-wrapper.jar || (cd android && gradle wrapper --gradle-version 8.11.1)
      - name: Assemble debug APK
        working-directory: android
        run: |
          chmod +x gradlew
          ./gradlew --no-daemon assembleDebug
      - name: Collect APK
        run: |
          mkdir -p artifacts
          cp android/app/build/outputs/apk/debug/app-debug.apk artifacts/submanager-v2.0.0-debug.apk
      - uses: actions/upload-artifact@v4
        with:
          name: submanager-apk
          path: artifacts/*.apk
          if-no-files-found: error
```
توضیح: کش `debug.keystore` باعث می‌شود امضای APK بین بیلدها ثابت بماند و آپدیت روی گوشی بدون حذف نصب انجام شود. اگر کش پاک شود، کاربر باید یک‌بار اپ را حذف و دوباره نصب کند (در `ANDROID.md` بنویس). امضای Release با keystore اختصاصی، خارج از محدوده این نسخه است (بخش ۹).

---

## ۵. قواعد سخت (Constraints) — نقض این‌ها رد کار است

1. **دست نزن** به: `src/**` (همه فایل‌ها)، `desktop/**`, `index.html`, `vite.config.ts`, `tsconfig.json`, `README.md`, `package-lock.json` به‌جز افزودن وابستگی‌های جدید.
2. در `package.json` فقط **افزودن**: وابستگی‌های Capacitor + اسکریپت‌های `build:mobile` و `typecheck:mobile`. هیچ نسخه‌ای از وابستگی‌های موجود تغییر نکند، هیچ اسکریپت موجودی حذف/تغییر نکند.
3. **هیچ بازنویسی/بازسازی پروژه نکن.** پوشه موجود `C:\workspace\submanager` را در جا استفاده کن؛ نسخه کپی/دوم نساز.
4. کد UI موبایل فقط در `mobile/`؛ تنظیمات موبایل فقط در `capacitor.config.ts`, `vite.mobile.config.ts`, `tsconfig.mobile.json`.
5. دروازه‌ی `window.desktop` تنها راه اتصال به پلتفرم است (`src/lib/platform.ts` دست‌نخورده).
6. **git:** فقط محلی. هرگز `push`, `pull`, `merge`, `rebase`, `reset --hard`, `push --force`. شاخه: `agent/submanager-android-v2`. `main` فقط برای ساختن شاخه استفاده می‌شود.
7. `git add -A` ممنوع. فقط مسیرهای مشخص را add کن. فایل‌های untracked موجود (`مستندات.html`, `.github/workflows/build-windows.yml`) را commit **نکن** و تغییر نده.
8. راز/کلید/توکن در کد و کامیت نگذار. keystore و `*.jks` هرگز commit نشوند.
9. وابستگی جدید جز فهرست بند ۴.۱ اضافه نکن. `--legacy-peer-deps`/`--force` ممنوع.
10. هیچ فاز را «تمام‌شده» اعلام نکن مگر دستورهای پذیرش همان فاز اجرا و سبز شده باشند. اگر چیزی را نتوانستی اجرا کنی، صریح بنویس.
11. `node -v` باید ≥ 20 باشد. اگر نبود، **متوقف شو** و گزارش بده (Capacitor 7 روی Node کمتر از 20 اجرا نمی‌شود).
12. تغییر رفتار یا ظاهر نسخه ویندوز مطلقاً ممنوع؛ چک نهایی: `git diff --stat main -- src desktop index.html vite.config.ts tsconfig.json` باید خالی باشد.

---

## ۶. نقشه راه فازها (به ترتیب اجرا)

> هر فاز: هدف · کارها · معیار پذیرش (دستور و نتیجه‌ی مورد انتظار). بعد از هر فاز: `PROGRESS.md` را به‌روز کن و commit بزن.

### فاز ۰ — پایه و شاخه
- **کارها:** `git switch -c agent/submanager-android-v2`؛ افزودن `PLAN.md` + `PROGRESS.md` + `CLINE_PROMPT.md` (فقط این سه مسیر) و commit با پیام `Baseline: android plan and progress`.
- **پذیرش:** `git branch --show-current` → `agent/submanager-android-v2`؛ `git log --oneline -1` شامل Baseline؛ `git status --porcelain` فقط untrackedهای قبلی را نشان دهد.

### فاز ۱ — زنجیره بیلد و اسکلت (ریسک‌ترین فاز؛ اول انجام شود)
- **کارها:**
  1. `npm ci` (بعد `node -v` را چک کن).
  2. نصب دقیق: `npm i --save-exact -D @capacitor/cli@7.6.11` و `npm i --save-exact @capacitor/core@7.6.11 @capacitor/android@7.6.11 @capacitor/app@7 @capacitor/filesystem@7 @capacitor/share@7` — سپس نسخه‌های resolve‌شده‌ی سه پلاگین را در `package.json` بدون `^` pin کن و در PROGRESS ثبت کن.
  3. `capacitor.config.ts`, `vite.mobile.config.ts`, `tsconfig.mobile.json` طبق ۴.۷.
  4. `mobile/index.html` + `mobile/styles.css` + `mobile/main.tsx` + `mobile/start.tsx` + پوسته‌ی موقت با ۴ تب و متن «در حال ساخت…».
  5. اسکریپت‌ها: `"build:mobile": "vite build --config vite.mobile.config.ts"`, `"typecheck:mobile": "tsc -p tsconfig.mobile.json --noEmit"`.
  6. `npm run build:mobile` → `npx cap add android` → تنظیمات ۴.۸ → `npx cap sync android`.
  7. `.github/workflows/build-android.yml` طبق ۴.۹.
- **پذیرش:**
  - `npm run typecheck:mobile` → کد خروج ۰
  - `npm run build:mobile` → کد خروج ۰ و وجود `mobile/dist/index.html`
  - `npx cap sync android` → کد خروج ۰ (بدون خطای plugin)
  - `git ls-files android/gradle/wrapper/gradle-wrapper.jar` → خروجی غیرخالی
  - `git status --porcelain | findstr "app/build"` → خالی (فایل‌های بیلد ترک نشده‌اند)
  - کلاس‌های Tailwind مخصوص موبایل در CSS تولیدشده هست: جست‌وجوی یک کلاس تنها-موبایل در `mobile/dist/index.html` → پیدا شود (اگر نشد، `@source "../mobile";` به `mobile/styles.css` اضافه کن)
  - `npm run build` (بیلد دسکتاپ) هنوز کد خروج ۰ → سالم ماندن مسیر ویندوز

### فاز ۲ — لایه بومی و صفحه اتصال
- **کارها:** `mobile/native/bridge.ts`, `http.ts`, `secure.ts` (فعلاً fallback localStorage), `files.ts`؛ `mobile/main.tsx` با ترتیب ۴.۲؛ `mobile/screens/SettingsScreen.tsx` با کارت اتصال (آدرس/کلید/تست/ذخیره) و `AppProvider` واقعی.
- **پذیرش:** `npm run typecheck:mobile` و `npm run build:mobile` سبز؛ در `mobile/dist/index.html` رشته‌ی `CapacitorHttp` وجود دارد؛ هیچ `window.desktop` دیگری در کد نیست (`grep -rn "window.desktop" mobile/` فقط در bridge.ts).
- **تست دستی بعدی (توسط مالک پروژه):** باز کردن اپ → وارد کردن آدرس/کلید واقعی → «تست اتصال» پیام موفق و موجودی نشان دهد.

### فاز ۳ — پوسته نهایی و داشبورد
- **کارها:** `ui/TopBar`, `ui/TabBar`, `ui/Screen`, `ui/Fab`؛ `mobile/native/app.ts` (Back + flush)؛ `DashboardScreen` با همه‌ی کارت‌ها/آمار/نمودار/بازه/هشدارها و استفاده مجدد از `SalesChart` و `PeriodPicker`.
- **پذیرش:** build/typecheck سبز؛ در کد داشبورد هیچ `fetch` و هیچ `Modal` دسکتاپی استفاده نشده؛ همه‌ی اعداد از `stats.ts` می‌آید (بدون فرمول جدید).

### فاز ۴ — فهرست اشتراک‌ها
- **کارها:** `SubscriptionsScreen` + `ServiceCard` + `PendingBox`؛ جست‌وجو/فیلتر/بازه/صفحه‌بندی/به‌روزرسانی کامل با پیشرفت و توقف/جمع‌های پایین/حالت خالی/«تنظیم نشده».
- **پذیرش:** build/typecheck سبز؛ شمارنده‌ی هر فیلتر با منطق `match()` دسکتاپ یکسان است؛ فهرست حذف‌شده‌ها ستون برگشتی را نشان می‌دهد.

### فاز ۵ — جزئیات و عملیات
- **کارها:** `ServiceDetailScreen` + `ActionSheet` + `LedgerList` + `MobileQr`؛ همه ۶ عملیات، اعتبارسنجی‌ها، هزینه تخمینی، تأییدها، «بررسی وضعیت»، فرم ویرایش محلی با محاسبه خودکار هزینه.
- **پذیرش:** build/typecheck سبز؛ هر شش عملیات به توابع `src/lib/ops.ts` وصل است (هیچ درخواست HTTP دستی در UI نوشته نشود)؛ متن تأیید مالی قبل از تغییر مبلغ نمایش داده می‌شود.

### فاز ۶ — ساخت اشتراک
- **کارها:** `CreateSubscriptionScreen` (پولی/تست، پلن/سفارشی، حجم/مدت، فروش، هزینه/سود آنی، مشتری/توضیح، تأیید، نتیجه موفق با QR/کپی، نتیجه نامشخص).
- **پذیرش:** build/typecheck سبز؛ هزینه با `costFor` محاسبه می‌شود؛ قبل از ارسال هیچ درخواست شبکه‌ای جز `create` وجود ندارد (`me` فقط اگر خالی بود).

### فاز ۷ — پلن‌ها و تنظیمات کامل
- **کارها:** `PlansScreen` (ساخت/ویرایش/حذف/اعتبارسنجی)؛ تکمیل `SettingsScreen`: بلوک‌های اطلاعات حساب، پشتیبان (`saveFileShare`)، بازیابی (`input[type=file]`)، لاگ‌ها (مشاهده/ذخیره/پاک‌کردن)، نسخه و مسیر DB.
- **پذیرش:** build/typecheck سبز؛ `restoreDb` فقط پس از تأیید صدا زده می‌شود؛ فایل پشتیبان با پسوند `.sqlite` و نام تاریخ‌دار ساخته می‌شود.

### فاز ۸ — ذخیره امن کلید (پلاگین بومی)
- **کارها:** `android/app/src/main/java/com/subman/android/SecureKeyPlugin.java` (AES/GCM + AndroidKeyStore)؛ ثبت در `MainActivity.onCreate` **قبل از** `super.onCreate` با `registerPlugin(SecureKeyPlugin.class)`؛ `mobile/native/secure.ts` با `registerPlugin` و fallback؛ مهاجرت خودکار کلید از localStorage به Keystore در اولین اجرا (خواندن، سپس نوشتن، سپس پاک‌کردن localStorage).
- **پذیرش:** build/typecheck سبز؛ `grep -n "registerPlugin" android/app/src/main/java/com/subman/android/MainActivity.java` خروجی دارد؛ اگر بیلد Gradle در CI به‌دلیل این فایل شکست خورد: **فایل جاوا و ثبت آن حذف شود**، fallback فعال بماند و در PROGRESS/REPORT ثبت شود (اپ نباید به‌خاطر این فاز از کار بیفتد).

### فاز ۹ — پالایش و تحویل
- **کارها:** آیکون/اسپلش ۴.۸، `versionCode/versionName`، متن‌های فارسی نهایی، حالت‌های خالی/خطا، `dvh`/safe-area، اندازه‌ی لمس، حذف کد مرده؛ `ANDROID.md` (نصب APK، امضا، عیب‌یابی، محدودیت‌ها)، `REPORT.md`، به‌روزرسانی `PROGRESS.md`.
- **پذیرش:** `npm run typecheck:mobile`, `npm run build:mobile`, `npx cap sync android`, `npm run build` (دسکتاپ) هر چهار سبز؛ `git diff --stat main -- src desktop` خالی؛ `git log --oneline main..HEAD` پیام فازها را نشان دهد.

---

## ۷. راهبرد تست

### ۷.۱ داخل محیط توسعه (Cline) — قابل اجرا
```
npm run typecheck:mobile      # انتظار: کد خروج ۰
npm run build:mobile          # انتظار: کد خروج ۰ + mobile/dist/index.html
npx cap sync android          # انتظار: کد خروج ۰
npm run build                 # انتظار: کد خروج ۰ (دسکتاپ سالم)
git diff --stat main -- src desktop index.html vite.config.ts tsconfig.json   # انتظار: خالی
```
> بیلد Gradle و ساخت APK **روی این سیستم اجرا نمی‌شود** (Android SDK/JDK نصب نیست) و نباید تلاش شود. مالک پروژه/ایجنت اصلی بعد از پایان کار، شاخه را push می‌کند و APK را از GitHub Actions می‌گیرد. اگر بیلد CI شکست خورد، خروجی خطا برای رفع به کد-نویس برگردانده می‌شود.

### ۷.۲ روی گوشی (چک‌لیست مالک پروژه پس از دریافت APK)
1. نصب APK (اجازه نصب از منبع ناشناس).
2. تنظیمات → آدرس + کلید واقعی → «تست اتصال» → پیام موفق و موجودی درست.
3. داشبورد: اعداد با نسخه ویندوز مقایسه شود (تعداد/فروش/سود) در بازه یکسان.
4. «به‌روزرسانی» کامل با نوار پیشرفت و «توقف» وسط کار → نوار قطع شود و خطا ندهد.
5. اشتراک‌ها: جست‌وجو/فیلتر/بازه؛ باز کردن یک اشتراک → QR و ساب‌لینک و کپی.
6. یک «اشتراک تست» بسازد → تأیید مالی → نتیجه با QR؛ سپس دوربین/اپ دیگر QR را بخواند.
7. افزایش حجم روی همان اشتراک → مبلغ کسرشده از پاسخ API نمایش داده شود و موجودی داشبورد به‌روز شود.
8. حذف اشتراک تست → مبلغ برگشتی (یا نبود آن) ثبت شود و در «حذف‌شده‌ها» بماند.
9. پشتیبان‌گیری → فایل در Files/Downloads ذخیره شود؛ بازیابی همان فایل → داده‌ها برگردند؛ پشتیبان ویندوز روی اندروید هم بازیابی شود (سازگاری متقابل).
10. بستن کامل اپ (از Recents بکش بیرون) و باز کردن مجدد → داده‌ها و تنظیمات سر جایشان باشند.
11. دکمه Back: بستن شیت → بازگشت به داشبورد → خروج.
12. کلید API: در لاگ‌ها و فایل پشتیبان پیدا نشود.
13. چرخش صفحه/کیبورد: فیلدهای فرم پوشانده نشوند.

---

## ۸. ریسک‌ها و وابستگی‌ها

| ریسک | اثر | مقابله |
|---|---|---|
| ناسازگاری نسخه AGP/Gradle → شکست CI (ریشه شکست تلاش قبلی) | بیلد APK ناموفق | نسخه‌های اسکافولد Capacitor 7 دستکاری نشوند؛ wrapper jar حتماً commit شود؛ Java 21 در CI |
| عدم وجود `gradle-wrapper.jar` در گیت (قواعد ignore) | `./gradlew` شکست می‌خورد | معیار پذیرش فاز ۱ + استپ «Ensure gradle wrapper jar» در workflow |
| Tailwind کلاس‌های `mobile/` را تشخیص ندهد | ظاهر بدون استایل | بررسی در معیار پذیرش فاز ۱ + fallback `@source` |
| `<input type="file">` در WebView برای بازیابی | بازیابی کار نکند | fallback: پلاگین file-picker هم‌نسخه ۷ (بدون `--legacy-peer-deps`)، ثبت در PROGRESS |
| `Share`/`Filesystem` روی دستگاه واقعی رفتار متفاوت | ذخیره پشتیبان ناقص | مسیر Cache + Share؛ تست دستی بند ۹ چک‌لیست |
| پلاگین جاوا `SecureKey` کامپایل نشود | شکست بیلد | فاز ۸ جدا و قابل حذف؛ fallback روشن |
| تفاوت ظاهری/رفتاری با دسکتاپ در آینده (دو کد UI) | نگهداری بیشتر | پذیرفته‌شده به‌خاطر شرط «تغییر نکردن src»؛ در REPORT مستند شود |
| خروجی HTML در مسیر تودرتو (`mobile/dist/mobile/index.html`) اگر `root` اشتباه باشد | Capacitor صفحه‌ای برای لود پیدا نمی‌کند (صفحهٔ سفید) | `root: mobile` در `vite.mobile.config.ts` + معیار پذیرش فاز ۱ (`mobile/dist/index.html` موجود باشد) |
| Node محلی < 20 | CLI کپسِیتور اجرا نمی‌شود | قاعده ۱۱: توقف و گزارش |

**وابستگی‌های خارجی:** دسترسی اینترنت برای `npm` و دانلود Gradle در CI؛ دسترسی به مخزن گیت‌هاب `mehdishaah/submanager` (فقط ایجنت اصلی push می‌کند).

**سؤال‌های باز (پاسخ داده شده / بسته):** محدوده تغییر فایل‌ها = فقط فایل جدید + افزایش در `package.json`؛ سبک UI = موبایل‌محور با همان امکانات؛ شاخه = `agent/submanager-android-v2`.

---

## ۹. خارج از محدوده (Out of Scope)
- امضای Release با keystore اختصاصی + انتشار در Google Play (مسیر توسعه‌یافته در `ANDROID.md` توضیح داده می‌شود، پیاده‌سازی نمی‌شود).
- نسخه iOS.
- اسکن QR با دوربین، نوتیفیکیشن، ویجت، حالت آفلاین کامل، چند حساب، بیومتریک.
- هر تغییری در کد/رفتار نسخه ویندوز یا بیلد آن.
- پاک‌سازی برنچ قدیمی `agent/submanager-android-v1`.

---

## ۱۰. تحویل به Cline — دستور نهایی
1. این فایل را کامل بخوان، بعد `PROGRESS.md` را باز کن.
2. فازها را **به ترتیب** و بدون پرش اجرا کن. هر فاز = یک یا چند commit کوچک با پیام واضح (`Phase 3: mobile shell and dashboard`).
3. بعد از هر فاز: دستورهای پذیرش بخش ۷.۱ را اجرا کن، نتیجه واقعی را در `PROGRESS.md` بنویس (فقط append)، commit بزن.
4. اگر یک راه ۳ بار شکست خورد، متوقف شو و در `PROGRESS.md` دلیل و گزینه‌های جایگزین را بنویس.
5. در پایان: `REPORT.md` (چه ساخته شد، چگونه بیلد می‌شود، چه چیزی تست شد/نشد، محدودیت‌ها) و پیام پایانی شامل نام شاخه و خروجی دستورهای پذیرش.
6. **push نکن، merge نکن، به `main` دست نزن.**
