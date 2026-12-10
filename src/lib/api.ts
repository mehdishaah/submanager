import { httpRequest, isDesktop } from './platform';
import { logError, logInfo, logWarn, setLogSecrets } from './logger';
import { num } from './format';

// ───────────────────────── پیکربندی ─────────────────────────
let cfg = { url: '', key: '' };

export function normalizeApiUrl(u: string): string {
  let t = u.trim();
  if (!t) return '';
  if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
  if (!t.endsWith('/')) t += '/';
  return t;
}
export function setApiConfig(url: string, key: string) {
  cfg = { url: normalizeApiUrl(url), key: key.trim() };
  setLogSecrets([cfg.key]);
}
export const isConfigured = () => !!cfg.url && !!cfg.key;
export const validKeyFormat = (k: string) => /^[A-Za-z0-9]{32}$/.test(k.trim());

// ───────────────────────── خطاها ─────────────────────────
export interface ApiErrorInit {
  message: string;
  http: number;
  raw: string;
  /** درخواست رسید یا نه مشخص نیست (قطع شبکه، تایم‌اوت، پاسخ نامعتبر، خطای پیش‌بینی‌نشده) */
  uncertain: boolean;
  kind: 'network' | 'api' | 'config';
  result?: unknown;
}
export class ApiError extends Error {
  http: number;
  raw: string;
  uncertain: boolean;
  kind: ApiErrorInit['kind'];
  result?: unknown;
  constructor(i: ApiErrorInit) {
    super(i.message);
    this.http = i.http;
    this.raw = i.raw;
    this.uncertain = i.uncertain;
    this.kind = i.kind;
    this.result = i.result;
  }
}

/** ترجمه متن خطای ثابت API (بخش ۱۰ مستندات) به فارسی */
export function translateError(raw: string, http: number, result?: unknown): string {
  const e = (raw || '').trim();
  const l = e.toLowerCase();
  if (l.startsWith('invalid json body')) return 'بدنه درخواست معتبر نبود (JSON نامعتبر).';
  if (l === 'you don\'t have enough fund!') {
    const price = (result as { price?: number } | undefined)?.price;
    return `موجودی کیف پول کافی نیست${typeof price === 'number' ? ` (مبلغ لازم: ${num(price)} تومان)` : ''}. ابتدا از بخش «افزایش موجودی» ربات کیف پول را شارژ کنید.`;
  }
  if (l === 'method is invalid') return 'آدرس API نام متد ندارد؛ آدرس را در تنظیمات بررسی کنید.';
  if (l === 'not authorized') return 'کلید API ارسال نشده است. کلید را در تنظیمات وارد کنید.';
  if (l === 'apikey is invalid') return 'قالب کلید API نادرست است (باید ۳۲ کاراکتر باشد).';
  if (l.startsWith('apikey is invalid or not found')) return 'کلید API پیدا نشد یا در ربات تغییر کرده است. کلید جدید را در تنظیمات وارد کنید.';
  if (l === 'api is not available') return 'وب‌سرویس موقتاً توسط مدیر ربات خاموش است.';
  if (/^method ".*" not found/.test(l)) return 'متد درخواستی در API وجود ندارد؛ آدرس API را بررسی کنید.';
  if (l === 'username format is incorrect!') return 'شناسه اشتراک نامعتبر است (باید ۹ کاراکتر حرف/عدد باشد).';
  if (l === 'service not found!') return 'این اشتراک در API پیدا نشد (حذف شده یا متعلق به این حساب نیست).';
  if (l === 'service is busy, try again') return 'سرویس مشغول است؛ هیچ مبلغی کسر نشده. چند لحظه بعد دوباره تلاش کنید.';
  if (l === 'gig & day is required!') return 'حجم و مدت الزامی است و باید عدد باشد.';
  const mm = e.match(/Minimum gig:\s*([\d.]+)\s*Minimum day:\s*([\d.]+)/i);
  if (mm) return `مقدار کمتر از حداقل مجاز است (حداقل حجم ${num(+mm[1], 2)} گیگ، حداقل مدت ${num(+mm[2])} روز).`;
  const mx = e.match(/Maximum gig:\s*([\d.]+)\s*Maximum day:\s*([\d.]+)/i);
  if (mx) return `مقدار بیشتر از سقف مجاز است (حداکثر حجم ${num(+mx[1])} گیگ، حداکثر مدت ${num(+mx[2])} روز).`;
  const md = e.match(/Minimum day:\s*([\d.]+)\s*Maximum day:\s*([\d.]+)/i);
  if (md) return `مدت باید بین ${num(+md[1])} تا ${num(+md[2])} روز باشد.`;
  if (/^Minimum day:\s*([\d.]+)/i.test(e)) return `حداقل مدت مجاز ${num(+(e.match(/([\d.]+)/)?.[1] ?? 1))} روز است.`;
  if (/^Maximum day:\s*([\d.]+)/i.test(e)) return `حداکثر مدت مجاز ${num(+(e.match(/([\d.]+)/)?.[1] ?? 0))} روز است.`;
  if (/^Minimum gig:\s*([\d.]+)/i.test(e)) return `حداقل حجم مجاز ${num(+(e.match(/([\d.]+)/)?.[1] ?? 1), 2)} گیگ است.`;
  if (/^Maximum gig:\s*([\d.]+)/i.test(e)) return `حداکثر حجم مجاز ${num(+(e.match(/([\d.]+)/)?.[1] ?? 0))} گیگ است.`;
  if (l === 'unlimited is not enabled') return 'فروش سرویس نامحدود برای این ربات فعال نیست.';
  if (l === 'test paramter is required!') return 'نوع اشتراک (تست/پولی) ارسال نشده است.';
  if (l === 'test must be 0 or 1') return 'مقدار نوع اشتراک نامعتبر است.';
  if (/^Maximum test is/i.test(e)) return 'ساخت اشتراک تست غیرفعال است یا سقف تعداد تست‌ها پر شده است.';
  if (l === 'day is required!') return 'تعداد روز الزامی است.';
  if (l === 'gig is required!') return 'مقدار حجم الزامی است.';
  if (l === 'service is unlimited') return 'به اشتراک نامحدود نمی‌توان حجم اضافه کرد.';
  if (l === 'status must be active or disabled') return 'وضعیت باید «فعال» یا «غیرفعال» باشد.';
  if (l === 'no service') return 'هنوز اشتراکی در API ثبت نشده است.';
  if (l === 'cant create service') return 'سرور اشتراک را نساخت. مبلغ به‌صورت خودکار برگشت داده شد.';
  if (l === 'cant get info' || l === 'cant get service info') return 'سرور سرویس‌ها لحظه‌ای پاسخ نداد؛ هیچ مبلغی کسر نشده. کمی بعد دوباره تلاش کنید.';
  if (l === 'cant reset usage' || l === 'cant update service') return 'تغییر روی سرور انجام نشد؛ در عملیات پولی مبلغ به‌صورت خودکار برگشت داده می‌شود.';
  if (l === 'cant delete service') return 'حذف روی سرور انجام نشد؛ اشتراک حذف نشده و مبلغی برنگشته است.';
  if (l === 'internal error') return 'خطای پیش‌بینی‌نشده در API. کمی بعد دوباره تلاش کنید.';
  if (!e) return http === 403 ? 'API پاسخی نداد (مثلاً لوکیشنی تعریف نشده است).' : `خطای نامشخص از API (کد ${http}).`;
  return `خطای API: ${e}`;
}

// ───────────────────────── فراخوانی ─────────────────────────
export interface ApiOk<T = Record<string, unknown>> {
  ok: true;
  error: string;
  result: T;
  http_code: number;
  [k: string]: unknown;
}

const MUTATING = new Set(['create', 'renew', 'upg_time', 'upg_size', 'delsv', 'change_link', 'reverse_mode']);

export async function api<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}, opts: { http?: 'GET' | 'POST'; timeout?: number } = {}): Promise<ApiOk<T>> {
  if (!isConfigured()) throw new ApiError({ message: 'ابتدا آدرس API و کلید را در «تنظیمات» وارد کنید.', http: 0, raw: '', uncertain: false, kind: 'config' });
  const http = opts.http ?? 'POST';
  const mutating = MUTATING.has(method);
  let url = cfg.url + method;
  const headers: Record<string, string> = { Authorization: `Bearer ${cfg.key}`, Accept: 'application/json' };
  let body: string | undefined;
  if (http === 'GET') {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && qs.set(k, String(v)));
    if ([...qs].length) url += '?' + qs.toString();
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(params);
  }
  const t0 = performance.now();
  const logName = `${method}${params.username ? ' ' + params.username : ''}`;
  const raw = await httpRequest({ url, method: http, headers, body, timeout: opts.timeout ?? 60000 });
  const ms = Math.round(performance.now() - t0);

  if ('netError' in raw) {
    logError(`${logName} → خطای شبکه (${raw.timeout ? 'timeout' : raw.netError}) ${ms}ms`);
    const hint = !isDesktop ? ' (در نسخه مرورگر ممکن است CORS مانع شود؛ از نسخه دسکتاپ استفاده کنید.)' : '';
    throw new ApiError({
      message: raw.timeout ? 'پاسخی از سرور دریافت نشد (پایان زمان انتظار).' + hint : 'ارتباط با سرور برقرار نشد؛ اینترنت و آدرس API را بررسی کنید.' + hint,
      http: 0,
      raw: raw.netError,
      uncertain: mutating,
      kind: 'network',
    });
  }

  let json: { ok?: boolean; error?: string; result?: unknown; http_code?: number } | null = null;
  try {
    json = JSON.parse(raw.text);
  } catch {
    json = null;
  }
  if (!json || typeof json !== 'object') {
    logError(`${logName} → پاسخ غیر JSON (HTTP ${raw.status}) ${ms}ms`);
    throw new ApiError({ message: `پاسخ نامعتبر از سرور (کد ${raw.status}). آدرس API را بررسی کنید.`, http: raw.status, raw: '', uncertain: mutating, kind: 'network' });
  }
  if (!json.ok) {
    const err = String(json.error ?? '');
    const code = Number(json.http_code ?? raw.status);
    const uncertain = mutating && code >= 500 && err.toLowerCase() === 'internal error';
    (code >= 500 ? logError : logWarn)(`${logName} → ${code} ${err || '(بدون متن)'} ${ms}ms`);
    throw new ApiError({ message: translateError(err, code, json.result), http: code, raw: err, uncertain, kind: 'api', result: json.result });
  }
  logInfo(`${logName} → OK ${ms}ms`);
  return json as ApiOk<T>;
}

// ───────────────────────── نوع‌های پاسخ ─────────────────────────
export interface MeResult {
  user_id?: number;
  balance: number;
  currency?: string;
  prices: { per_gb: number; per_day: number; unlimited_per_day: number; test: number; activation?: number; custom?: boolean };
  limits: {
    min_gig: number; max_gig: number; min_day: number; max_day: number; min_add_gig: number; min_add_day: number;
    unlimited_enabled: boolean; test_enabled: boolean; test_gig: number; test_day: number; max_tests: number; tests_used: number;
  };
  services?: { total: number; active: number };
}

export const getMe = () => api<MeResult>('me', {}, { http: 'GET', timeout: 30000 });

/** قیمت طبق فرمول مستندات: حجمی = gig×per_gb + day×per_day ؛ نامحدود = day×unlimited_per_day */
export function formulaPrice(me: MeResult, gig: number, day: number): number {
  if (gig === 0) return Math.round(day * me.prices.unlimited_per_day);
  return Math.round(gig * me.prices.per_gb + day * me.prices.per_day);
}
