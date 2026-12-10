import { api, ApiError } from './api';
import { addLedger, allServices, getService, markMissing, patchService, upsertRemote } from './db';
import { logInfo, logWarn } from './logger';
import { nowSec } from './format';
import { autoRecordCosts } from './pricing';

const FATAL = /apikey|not authorized|api is not available|method is invalid/i;
export const isFatal = (e: unknown) => e instanceof ApiError && (e.kind === 'config' || FATAL.test(e.raw));
const isNotFound = (e: unknown) => e instanceof ApiError && /service not found/i.test(e.raw);

/** اجرای کنترل‌شده با تعداد همزمانی محدود */
export async function mapLimit<T>(items: T[], limit: number, fn: (x: T, i: number) => Promise<void>, signal?: AbortSignal) {
  let idx = 0;
  const worker = async () => {
    while (idx < items.length && !signal?.aborted) {
      const i = idx++;
      try {
        await fn(items[i], i);
      } catch (e) {
        idx = items.length; // توقف بقیه کارگرها
        throw e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/**
 * سرور هیچ‌وقت اشتباه نمی‌کند: اشتراکی که info آن را «پیدا نشد» اعلام کند، دیگر روی سرور نیست
 * (مثلاً از ربات یا جای دیگر حذف شده). آن را از فهرست اشتراک‌ها و شمارنده‌های داشبورد برمی‌داریم
 * و به «حذف‌شده‌ها» می‌بریم؛ هزینه و قیمت فروش آن در حسابداری می‌ماند.
 * (مبلغ برگشتی در این حالت نامشخص است.)
 */
function archiveMissing(username: string) {
  const s = getService(username);
  markMissing([username], true);
  if (!s || s.deleted) return;
  patchService(username, { deleted: 1, deleted_at: nowSec() });
  addLedger({
    username, type: 'delete', status: 'success', cost: null, sale: null, refund: null,
    detail: 'اشتراک در API پیدا نشد (خارج از نرم‌افزار حذف شده)؛ به «حذف‌شده‌ها» منتقل شد. مبلغ برگشتی نامشخص است.',
  });
  logInfo(`اشتراک ${username} روی سرور نیست؛ به حذف‌شده‌ها منتقل شد`);
}

/** دریافت اطلاعات تازه یک اشتراک از info (زنده) */
export async function refreshOne(username: string): Promise<'ok' | 'missing'> {
  try {
    const res = await api<Record<string, unknown>>('info', { username }, { http: 'GET', timeout: 45000 });
    upsertRemote([res.result], { fresh: true, now: nowSec() });
    return 'ok';
  } catch (e) {
    if (isNotFound(e)) {
      archiveMissing(username);
      return 'missing';
    }
    throw e;
  }
}

export interface ListSyncResult {
  total: number;
  fetched: number;
  missing: number;
}
let listRun: Promise<ListSyncResult> | null = null;

/** همگام‌سازی فهرست با صفحه‌بندی clients (limit/offset) */
export function syncList(): Promise<ListSyncResult> {
  if (listRun) return listRun;
  listRun = (async () => {
    const limit = 100;
    let offset = 0;
    let total = Infinity;
    let pages = 0;
    const seen = new Set<string>();
    const now = nowSec();
    while (offset < total && pages < 300) {
      pages++;
      let list: Record<string, unknown>[] = [];
      try {
        const res = await api<{ count?: number; total?: number; list?: Record<string, unknown>[] }>('clients', { limit, offset }, { http: 'GET', timeout: 60000 });
        list = Array.isArray(res.result?.list) ? res.result.list : [];
        const t = Number(res.result?.total);
        total = Number.isFinite(t) ? t : offset + list.length;
      } catch (e) {
        if (e instanceof ApiError && /^no service$/i.test(e.raw)) {
          total = 0;
          break;
        }
        throw e;
      }
      if (!list.length) break;
      upsertRemote(list, { fresh: false, now });
      list.forEach((s) => typeof s.username === 'string' && seen.add(s.username));
      offset += list.length;
    }
    // اشتراک‌های محلی که در فهرست نیامدند (مثلاً تست‌ها؛ clients همه‌شان را نمی‌آورد): با info راستی‌آزمایی می‌شوند.
    // اگر info وجود داشتنشان را تأیید کند می‌مانند؛ اگر «پیدا نشد» بگوید، به حذف‌شده‌ها می‌روند.
    const unseen = allServices()
      .filter((s) => !seen.has(s.username) && now - (s.fresh_at ?? 0) > 120)
      .map((s) => s.username)
      .slice(0, 150);
    let missing = 0;
    await mapLimit(unseen, 4, async (u) => {
      try {
        if ((await refreshOne(u)) === 'missing') missing++;
      } catch (e) {
        if (isFatal(e)) throw e;
        logWarn(`راستی‌آزمایی ${u} ناموفق بود`);
      }
    });
    autoRecordCosts();
    logInfo(`همگام‌سازی فهرست: ${seen.size} اشتراک از ${Number.isFinite(total) ? total : '?'}`);
    return { total: Number.isFinite(total) ? total : seen.size, fetched: seen.size, missing };
  })().finally(() => {
    listRun = null;
  });
  return listRun;
}

export interface RefreshProgress {
  phase: 'list' | 'details';
  done: number;
  total: number;
}
export interface RefreshResult {
  total: number;
  updated: number;
  failed: number;
  cancelled: boolean;
}
let allRun: Promise<RefreshResult> | null = null;

/** دکمه «به‌روزرسانی»: فهرست + اطلاعات زنده تک‌تک اشتراک‌ها با همزمانی ۴ */
export function refreshAll(onProgress?: (p: RefreshProgress) => void, signal?: AbortSignal): Promise<RefreshResult> {
  if (allRun) return allRun;
  allRun = (async () => {
    onProgress?.({ phase: 'list', done: 0, total: 1 });
    await syncList();
    const targets = allServices().filter((s) => !s.remote_missing).map((s) => s.username);
    let done = 0;
    let updated = 0;
    let failed = 0;
    onProgress?.({ phase: 'details', done, total: targets.length });
    await mapLimit(
      targets,
      4,
      async (u) => {
        try {
          const r = await refreshOne(u);
          if (r === 'ok') updated++;
        } catch (e) {
          if (isFatal(e)) throw e;
          failed++;
        }
        onProgress?.({ phase: 'details', done: ++done, total: targets.length });
      },
      signal,
    );
    autoRecordCosts();
    logInfo(`به‌روزرسانی کامل: ${updated} موفق، ${failed} ناموفق از ${targets.length}`);
    return { total: targets.length, updated, failed, cancelled: !!signal?.aborted };
  })().finally(() => {
    allRun = null;
  });
  return allRun;
}
