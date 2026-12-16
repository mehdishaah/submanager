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

