import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, TriangleAlert, XCircle } from 'lucide-react';
import { getMe, normalizeApiUrl, setApiConfig, ApiError, type MeResult } from '../lib/api';
import { getSetting, openDb, setSetting, subscribeDb } from '../lib/db';
import { getSecret, setSecret } from '../lib/platform';
import { logInfo } from '../lib/logger';
import { Button, Modal } from '../components/ui';

export type Page = 'dashboard' | 'subs' | 'plans' | 'settings';
type ToastKind = 'success' | 'error' | 'info' | 'warn';
interface ToastItem { id: number; kind: ToastKind; msg: string }
interface ConfirmOpts { title: string; body: ReactNode; confirmText?: string; danger?: boolean }

interface Ctx {
  ready: boolean;
  bootError: string | null;
  apiUrl: string;
  hasKey: boolean;
  configured: boolean;
  me: MeResult | null;
  meError: string | null;
  meLoading: boolean;
  meAt: number | null;
  refreshMe: () => Promise<MeResult | null>;
  adjustMeBalance: (delta: number) => void;
  saveConfig: (url: string, key: string | null) => Promise<void>;
  version: number;
  page: Page;
  go: (p: Page) => void;
  detailUser: string | null;
  openService: (u: string | null) => void;
  createOpen: boolean;
  setCreateOpen: (v: boolean) => void;
  toast: (kind: ToastKind, msg: string) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
}

const C = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(C);
  if (!c) throw new Error('AppProvider missing');
  return c;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [apiUrl, setApiUrl] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [me, setMe] = useState<MeResult | null>(null);
  const [meError, setMeError] = useState<string | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [meAt, setMeAt] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState<Page>('dashboard');
  const [detailUser, setDetailUser] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const tid = useRef(0);
  const meReq = useRef(0);
  const mePromise = useRef<Promise<MeResult | null> | null>(null);

  const toast = useCallback((kind: ToastKind, msg: string) => {
    const id = ++tid.current;
    setToasts((t) => [...t.slice(-3), { id, kind, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 4000);
  }, []);

  const refreshMe = useCallback(() => {
    if (mePromise.current) return mePromise.current;
    const req = ++meReq.current;
    setMeLoading(true);
    const request = (async (): Promise<MeResult | null> => {
      try {
        const r = await getMe();
        if (req !== meReq.current) return null;
        setMe(r.result);
        setSetting('me_cache', JSON.stringify(r.result));
        setMeError(null);
        setMeAt(Math.floor(Date.now() / 1000));
        return r.result;
      } catch (e) {
        if (req === meReq.current) setMeError(e instanceof ApiError ? e.message : 'خطا در دریافت اطلاعات حساب');
        return null;
      } finally {
        if (req === meReq.current) {
          setMeLoading(false);
          mePromise.current = null;
        }
      }
    })();
    mePromise.current = request;
    return request;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await openDb();
        const url = getSetting('api_url');
        const key = await getSecret();
        try {
          const cached = getSetting('me_cache');
          if (cached) {
            const parsed = JSON.parse(cached) as MeResult;
            if (parsed && parsed.prices && parsed.limits && Number.isFinite(parsed.balance)) setMe(parsed);
          }
        } catch {
          // Cache is only a fast offline fallback; the API response remains authoritative.
        }
        setApiUrl(url);
        setHasKey(!!key);
        setApiConfig(url, key);
        setReady(true);
        logInfo('نرم‌افزار آغاز شد');
        if (url && key) void refreshMe();
      } catch (e) {
        setBootError(e instanceof Error ? e.message : String(e));
      }
    })();
    const off = subscribeDb(() => setVersion((v) => v + 1));
    return () => {
      off();
    };
  }, [refreshMe]);

  const adjustMeBalance = useCallback((delta: number) => {
    setMe((current) => {
      if (!current || !Number.isFinite(delta)) return current;
      const next = { ...current, balance: Math.max(0, current.balance + delta) };
      setSetting('me_cache', JSON.stringify(next));
      return next;
    });
  }, []);

  const saveConfig = useCallback(async (url: string, key: string | null) => {
    const u = normalizeApiUrl(url);
    setSetting('api_url', u);
    setSetting('me_cache', '');
    if (key !== null) await setSecret(key.trim());
    const k = key !== null ? key.trim() : await getSecret();
    setApiUrl(u);
    setHasKey(!!k);
    setApiConfig(u, k);
    meReq.current++;
    mePromise.current = null;
    setMe(null);
    setMeError(null);
  }, []);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setConfirmState({ ...o, resolve })), []);

  const value = useMemo<Ctx>(
    () => ({
      ready, bootError, apiUrl, hasKey, configured: !!apiUrl && hasKey, me, meError, meLoading, meAt, refreshMe, adjustMeBalance, saveConfig, version,
      page, go: setPage, detailUser, openService: setDetailUser, createOpen, setCreateOpen, toast, confirm,
    }),
    [ready, bootError, apiUrl, hasKey, me, meError, meLoading, meAt, refreshMe, adjustMeBalance, saveConfig, version, page, detailUser, createOpen, toast, confirm],
  );

  const closeConfirm = (v: boolean) => {
    confirmState?.resolve(v);
    setConfirmState(null);
  };

  return (
    <C.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 start-5 z-[70] flex w-96 max-w-[90vw] flex-col gap-2">
        {toasts.map((t) => {
          const I = { success: CheckCircle2, error: XCircle, info: Info, warn: TriangleAlert }[t.kind];
          const col = { success: 'text-emerald-500', error: 'text-rose-500', info: 'text-sky-500', warn: 'text-amber-500' }[t.kind];
          return (
            <div key={t.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-pop anim-pop">
              <I className={`mt-0.5 size-5 shrink-0 ${col}`} />
              <div className="leading-6 text-slate-700">{t.msg}</div>
            </div>
          );
        })}
      </div>
      <Modal
        open={!!confirmState}
        onClose={() => closeConfirm(false)}
        title={confirmState?.title}
        size="sm"
        footer={
          <>
            <Button onClick={() => closeConfirm(false)}>انصراف</Button>
            <Button variant={confirmState?.danger ? 'danger' : 'primary'} onClick={() => closeConfirm(true)}>
              {confirmState?.confirmText ?? 'تأیید'}
            </Button>
          </>
        }
      >
        <div className="text-sm leading-7 text-slate-700">{confirmState?.body}</div>
      </Modal>
    </C.Provider>
  );
}
