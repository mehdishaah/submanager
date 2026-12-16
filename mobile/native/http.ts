import { CapacitorHttp } from '@capacitor/core';
import type { HttpReq, RawResponse } from '@/lib/platform';

/** بدنه‌ی JSON رشته‌ای را به شیء تبدیل می‌کند تا CapacitorHttp آن را درست بنویسد */
function bodyData(body?: string): unknown {
  if (!body) return undefined;
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return body;
  }
}

/**
 * پیاده‌سازی nativeHttp با CapacitorHttp: بدون CORS و با کنترل تایم‌اوت.
 * رفتار `{ netError, timeout }` عیناً مثل نسخه دسکتاپ حفظ می‌شود تا api.ts
 * بتواند عملیات مالی «نامشخص» را تشخیص دهد.
 */
export async function nativeHttp(req: HttpReq): Promise<RawResponse> {
  try {
    const res = await CapacitorHttp.request({
      url: req.url,
      method: req.method,
      headers: req.headers,
      data: bodyData(req.body),
      connectTimeout: 20000,
      readTimeout: Math.min(req.timeout, 180000),
      responseType: 'text',
    });
    const text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
    return { status: res.status, text };
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    return { netError: m, timeout: /timeout|timed out/i.test(m) };
  }
}
