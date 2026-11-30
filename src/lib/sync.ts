import { api, ApiError } from './api';
import { allServices, markMissing, upsertRemote } from './db';
import { logInfo, logWarn } from './logger';
import { nowSec } from './format';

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

/** دریافت اطلاعات تازه یک اشتراک از info (زنده) */
export async function refreshOne(username: string): Promise<'ok' | 'missing'> {
  try {
    const res = await api<Record<string, unknown>>('info', { username }, { http: 'GET', timeout: 45000 });
    upsertRemote([res.result], { fresh: true, now: nowSec() });
    return 'ok';
  } catch (e) {
    if (isNotFound(e)) {
      markMissing([username], true);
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
    let complete = true;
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
    if (offset < total) complete = false;
    // اشتراک‌های محلی که در فهرست نیامدند: فهرست ممکن است کش باشد، پس با info راستی‌آزمایی می‌شوند
    const unseen = allServices().filter((s) => !seen.has(s.username)).map((s) => s.username).slice(0, 30);
    const verified = new Set<string>();
    let missing = 0;
    await mapLimit(unseen, 3, async (u) => {
      try {
        if ((await refreshOne(u)) === 'missing') missing++;
        else verified.add(u);
      } catch (e) {
        if (isFatal(e)) throw e;
        logWarn(`راستی‌آزمایی ${u} ناموفق بود`);
      }
    });
    // clients فهرست مرجع سرویس‌های موجود است. رکوردهای مالی حذف نمی‌شوند، اما
    // اشتراک پولی غایب از فهرست از شمارش وضعیت فعلی کنار گذاشته می‌شود.
    // تست‌ها را عمداً از reconciliation مستثنا می‌کنیم چون بعضی پنل‌ها آن‌ها را
    // در clients برنمی‌گردانند؛ حذف‌شده‌های محلی نیز به تاریخچه دست‌نخورده می‌مانند.
    if (complete) {
      const absent = allServices().filter((s) => !s.is_test && !seen.has(s.username) && !verified.has(s.username)).map((s) => s.username);
      markMissing(absent, true);
    }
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
    logInfo(`به‌روزرسانی کامل: ${updated} موفق، ${failed} ناموفق از ${targets.length}`);
    return { total: targets.length, updated, failed, cancelled: !!signal?.aborted };
  })().finally(() => {
    allRun = null;
  });
  return allRun;
}
