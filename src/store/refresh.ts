import { useSyncExternalStore } from 'react';
import { ApiError } from '../lib/api';
import { refreshAll, syncList, type RefreshResult } from '../lib/sync';

export interface RefreshState {
  running: boolean;
  mode: 'list' | 'full' | null;
  done: number;
  total: number;
  error: string | null;
  lastListAt: number;
  lastFullAt: number;
}
let state: RefreshState = { running: false, mode: null, done: 0, total: 0, error: null, lastListAt: 0, lastFullAt: 0 };
const subs = new Set<() => void>();
let abort: AbortController | null = null;
const set = (p: Partial<RefreshState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
export const useRefreshState = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
    () => state,
  );
const msg = (e: unknown) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'خطای ناشناخته');

/** همگام‌سازی سریع فهرست (clients). اگر کار دیگری در حال اجراست، نادیده گرفته می‌شود. */
export async function runListSync(minAgeSec = 0): Promise<boolean> {
  if (state.running) return false;
  if (minAgeSec && Date.now() - state.lastListAt < minAgeSec * 1000) return false;
  set({ running: true, mode: 'list', done: 0, total: 1, error: null });
  try {
    await syncList();
    set({ running: false, mode: null, lastListAt: Date.now() });
    return true;
  } catch (e) {
    set({ running: false, mode: null, error: msg(e) });
    return false;
  }
}

/** دکمه «به‌روزرسانی»: فهرست + اطلاعات زنده همه اشتراک‌ها */
export async function runFullRefresh(): Promise<RefreshResult | null> {
  if (state.running) return null;
  abort = new AbortController();
  set({ running: true, mode: 'full', done: 0, total: 0, error: null });
  try {
    const r = await refreshAll((p) => set({ done: p.phase === 'list' ? 0 : p.done, total: p.phase === 'list' ? 0 : p.total }), abort.signal);
    set({ running: false, mode: null, lastListAt: Date.now(), lastFullAt: Date.now() });
    return r;
  } catch (e) {
    set({ running: false, mode: null, error: msg(e) });
    return null;
  } finally {
    abort = null;
  }
}
export const cancelRefresh = () => abort?.abort();
