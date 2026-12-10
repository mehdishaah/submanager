import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, TriangleAlert, XCircle } from 'lucide-react';
import { getMe, normalizeApiUrl, setApiConfig, ApiError, type MeResult } from '../lib/api';
import { getSetting, openDb, setSetting, subscribeDb } from '../lib/db';
import { getSecret, setSecret } from '../lib/platform';
import { logInfo } from '../lib/logger';
import { clearMeCache, FALLBACK_ME, loadMeCache, saveMeCache } from '../lib/pricing';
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
  /** آخرین پاسخ me (ذخیره‌شده در پایگاه داده؛ بین اجراها می‌ماند) */
  me: MeResult | null;
  /** قیمت‌ها/محدودیت‌ها برای محاسبه: me ذخیره‌شده، یا مقادیر ثابت اگر هنوز دریافت نشده */
  pricing: MeResult;
  meError: string | null;
  meLoading: boolean;
  meAt: number | null;
  refreshMe: () => Promise<MeResult | null>;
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
  const [meError, setMeError] = useState<string | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState<Page>('dashboard');
  const [detailUser, setDetailUser] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const cache = useMemo(() => (ready ? loadMeCache() : null), [ready, version]);
  const me = cache?.me ?? null;
  const meAt = cache?.at ?? null;
  const tid = useRef(0);
  const meReq = useRef(0);

  const toast = useCallback((kind: ToastKind, msg: string) => {
    const id = ++tid.current;
    setToasts((t) => [...t.slice(-3), { id, kind, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 4000);
  }, []);

  const refreshMe = useCallback(async () => {
    const req = ++meReq.current;
    setMeLoading(true);
    try {
      const r = await getMe();
      if (req !== meReq.current) return null;
      saveMeCache(r.result);
      setMeError(null);
      return r.result;
    } catch (e) {
      if (req === meReq.current) setMeError(e instanceof ApiError ? e.message : 'خطا در دریافت اطلاعات حساب');
      return null;
    } finally {
      if (req === meReq.current) setMeLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await openDb();
        const url = getSetting('api_url');
        const key = await getSecret();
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

  const saveConfig = useCallback(async (url: string, key: string | null) => {
    const u = normalizeApiUrl(url);
    setSetting('api_url', u);
    if (key !== null) await setSecret(key.trim());
    const k = key !== null ? key.trim() : await getSecret();
    setApiUrl(u);
    setHasKey(!!k);
    setApiConfig(u, k);
    if (u !== apiUrl || (key !== null && key.trim() !== '')) clearMeCache();
    setMeError(null);
  }, [apiUrl]);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setConfirmState({ ...o, resolve })), []);

  const value = useMemo<Ctx>(
    () => ({
      ready, bootError, apiUrl, hasKey, configured: !!apiUrl && hasKey, me, pricing: me ?? FALLBACK_ME, meError, meLoading, meAt, refreshMe, saveConfig, version,
      page, go: setPage, detailUser, openService: setDetailUser, createOpen, setCreateOpen, toast, confirm,
    }),
    [ready, bootError, apiUrl, hasKey, me, meError, meLoading, meAt, refreshMe, saveConfig, version, page, detailUser, createOpen, toast, confirm],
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
