import { allServices, getSetting, patchService, setSetting, type Svc } from './db';
import { formulaPrice, type MeResult } from './api';
import { GB } from './format';
import { totalDays } from './stats';

/**
 * قیمت‌ها ثابت‌اند: هر گیگ ۱۰۰۰ تومان، هر روز ۱۰۰ تومان، هر تست ۱۵۰ تومان.
 * این مقادیر فقط وقتی استفاده می‌شوند که هنوز هیچ پاسخی از «me» ذخیره نشده باشد.
 * به محض اینکه «me» یک بار اجرا شد (راه‌اندازی برنامه، تنظیمات، دکمه «به‌روزرسانی»)،
 * پاسخ آن در پایگاه داده ذخیره می‌شود و تمام محاسبه‌ها (بدون هیچ درخواست شبکه) از همان استفاده می‌کنند.
 */
export const FALLBACK_ME: MeResult = {
  balance: 0,
  currency: 'toman',
  prices: { per_gb: 1000, per_day: 100, unlimited_per_day: 0, test: 150, custom: false },
  limits: {
    min_gig: 0.5, max_gig: 10000, min_day: 1, max_day: 3650, min_add_gig: 1, min_add_day: 1,
    unlimited_enabled: false, test_enabled: true, test_gig: 0.3, test_day: 1, max_tests: 100000, tests_used: 0,
  },
};

const KEY = 'me_cache';
export interface MeCache {
  me: MeResult;
  at: number;
}

export function loadMeCache(): MeCache | null {
  try {
    const raw = getSetting(KEY, '');
    if (!raw) return null;
    const j = JSON.parse(raw) as MeCache;
    return j && j.me && j.me.prices && j.me.limits ? j : null;
  } catch {
    return null;
  }
}
export function saveMeCache(me: MeResult, at = Math.floor(Date.now() / 1000)) {
  setSetting(KEY, JSON.stringify({ me, at } satisfies MeCache));
}
export const clearMeCache = () => setSetting(KEY, '');

/** me ذخیره‌شده، یا مقادیر ثابت پیش‌فرض اگر هنوز دریافت نشده باشد */
export const pricingMe = (): MeResult => loadMeCache()?.me ?? FALLBACK_ME;

/** اصلاح موجودی ذخیره‌شده پس از عملیات (بدون درخواست شبکه). با «me» بعدی با مقدار واقعی جایگزین می‌شود. */
export function adjustCachedBalance(delta: number, isTest = false) {
  const c = loadMeCache();
  if (!c) return;
  const me: MeResult = { ...c.me, balance: c.me.balance + delta, limits: { ...c.me.limits } };
  if (isTest) me.limits.tests_used = (me.limits.tests_used ?? 0) + 1;
  saveMeCache(me, c.at);
}

/** هزینه ساخت یک اشتراک با پارامترهای دلخواه (gig = 0 → نامحدود) */
export function costFor(me: MeResult, gig: number, day: number, test = false): number {
  return test ? me.prices.test : formulaPrice(me, gig, day);
}

/** هزینه خودکار یک اشتراک موجود، بر اساس حجم کل و مدت کل آن. null = قابل محاسبه نیست. */
export function autoCostOf(s: Svc, me: MeResult): number | null {
  if (s.is_test) return me.prices.test;
  const days = totalDays(s);
  if (!days || days <= 0) return null;
  if (s.unlimited) return me.prices.unlimited_per_day > 0 ? Math.round(days * me.prices.unlimited_per_day) : null;
  if (!s.data_limit || s.data_limit <= 0) return null;
  return Math.round((s.data_limit / GB) * me.prices.per_gb + days * me.prices.per_day);
}

/**
 * ثبت خودکار هزینه برای اشتراک‌هایی که هزینه‌شان ثبت نشده است (اشتراک‌های قدیمی/تست).
 * هزینه‌ای که قبلاً ثبت شده (از API یا دستی) هرگز تغییر نمی‌کند و همیشه قابل ویرایش است.
 * قیمت فروش تست‌ها هم صفر ثبت می‌شود.
 */
export function autoRecordCosts(): number {
  const me = pricingMe();
  let n = 0;
  for (const s of allServices(true)) {
    const patch: Parameters<typeof patchService>[1] = {};
    if (s.cost == null) {
      const c = autoCostOf(s, me);
      if (c != null) {
        patch.cost = c;
        patch.cost_src = 'auto';
      }
    }
    if (s.is_test && s.sale_price == null) patch.sale_price = 0;
    if (Object.keys(patch).length) {
      patchService(s.username, patch);
      n++;
    }
  }
  return n;
}
