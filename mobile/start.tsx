import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LayoutDashboard, Layers, Settings as SettingsIcon, Users, Zap } from 'lucide-react';
import clsx from 'clsx';
import { AppProvider, useApp, type Page } from '@/store/AppContext';
import { Alert, Spinner } from '@/components/ui';
import { toman } from '@/lib/format';
import SettingsScreen from './screens/SettingsScreen';

const TABS: { key: Page; label: string; icon: typeof Users }[] = [
  { key: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'subs', label: 'اشتراک‌ها', icon: Users },
  { key: 'plans', label: 'پلن‌ها', icon: Layers },
  { key: 'settings', label: 'تنظیمات', icon: SettingsIcon },
];

/** پوسته موقت فاز ۲ — در فاز ۳ با TopBar/TabBar نهایی جایگزین می‌شود */
function MobileShell() {
  const { ready, bootError, page, go, me, configured, meError } = useApp();

  if (bootError) {
    return (
      <div className="grid min-h-[100dvh] place-items-center p-6">
        <Alert tone="red">خطا در بارگذاری پایگاه داده: {bootError}</Alert>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f3f5fa]">
      <header className="safe-top sticky top-0 z-20 bg-gradient-to-l from-slate-900 to-indigo-950 text-white shadow-lg shadow-slate-900/10">
        <div className="flex h-14 items-center gap-3 px-4">
          <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600">
            <Zap className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-extrabold">{TABS.find((t) => t.key === page)?.label}</div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
              <span className={clsx('size-1.5 rounded-full', !configured ? 'bg-slate-500' : meError ? 'bg-rose-500' : me ? 'bg-emerald-400' : 'bg-amber-400')} />
              {!configured ? 'اتصال تنظیم نشده' : meError ? 'خطا در اتصال' : me ? 'متصل' : 'در حال اتصال…'}
            </div>
          </div>
          {me && <div className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-bold tabular-nums">{toman(me.balance)}</div>}
        </div>
      </header>

      <main className="min-h-0 flex-1 px-3 py-4">
        {!ready ? (
          <div className="grid h-64 place-items-center">
            <div className="flex flex-col items-center gap-3 text-slate-500">
              <Spinner className="size-7" />
              <span className="text-sm">در حال بارگذاری…</span>
            </div>
          </div>
        ) : page === 'settings' ? (
          <SettingsScreen />
        ) : (
          <div className="grid h-64 place-items-center text-sm text-slate-500">در حال ساخت…</div>
        )}
      </main>

      <nav className="safe-bottom sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="grid grid-cols-4">
          {TABS.map(({ key, label, icon: I }) => (
            <button
              key={key}
              onClick={() => go(key)}
              className={clsx('tap-44 flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium', page === key ? 'text-indigo-600' : 'text-slate-400')}
            >
              <I className="size-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function start() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppProvider>
        <MobileShell />
      </AppProvider>
    </StrictMode>,
  );
}

