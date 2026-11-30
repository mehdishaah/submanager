import { LayoutDashboard, Layers, Settings as SettingsIcon, Users, Wallet, Zap } from 'lucide-react';
import clsx from 'clsx';
import { AppProvider, useApp, type Page } from './store/AppContext';
import { Alert, Spinner } from './components/ui';
import Dashboard from './pages/Dashboard';
import Subscriptions from './pages/Subscriptions';
import Plans from './pages/Plans';
import Settings from './pages/Settings';
import ServiceDetail from './components/ServiceDetail';
import CreateSubscription from './components/CreateSubscription';
import { toman } from './lib/format';

const NAV: { key: Page; label: string; icon: typeof Users }[] = [
  { key: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'subs', label: 'اشتراک‌ها', icon: Users },
  { key: 'plans', label: 'پلن‌ها', icon: Layers },
  { key: 'settings', label: 'تنظیمات', icon: SettingsIcon },
];

function Shell() {
  const { ready, bootError, page, go, me, configured, meError, detailUser, openService, createOpen, setCreateOpen } = useApp();

  if (bootError) {
    return <div className="grid h-full place-items-center p-8"><Alert tone="red">خطا در بارگذاری پایگاه داده: {bootError}</Alert></div>;
  }
  if (!ready) {
    return (
      <div className="grid h-full place-items-center">
        <div className="flex flex-col items-center gap-3 text-slate-500"><Spinner className="size-8" /><span className="text-sm">در حال بارگذاری…</span></div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      <aside className="flex w-60 shrink-0 flex-col bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 text-slate-300">
        <div className="flex items-center gap-3 px-5 pb-6 pt-6">
          <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-900/50"><Zap className="size-5" /></div>
          <div>
            <div className="text-[15px] font-extrabold text-white">مدیریت اشتراک</div>
            <div className="text-[11px] text-slate-400">پنل فروش عمده</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map(({ key, label, icon: I }) => (
            <button key={key} onClick={() => go(key)} className={clsx('flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition', page === key ? 'bg-white/10 text-white shadow-inner ring-1 ring-white/10' : 'hover:bg-white/5 hover:text-white')}>
              <I className={clsx('size-5', page === key ? 'text-indigo-300' : 'text-slate-400')} />
              {label}
              {page === key && <span className="ms-auto h-5 w-1 rounded-full bg-indigo-400" />}
            </button>
          ))}
        </nav>
        <div className="m-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
          <div className="flex items-center gap-2 text-[11px] text-slate-400"><Wallet className="size-3.5" /> موجودی کیف پول</div>
          <div className="mt-1.5 text-[15px] font-extrabold text-white tabular-nums">{me ? toman(me.balance) : '—'}</div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px]">
            <span className={clsx('size-2 rounded-full', !configured ? 'bg-slate-500' : meError ? 'bg-rose-500' : me ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse')} />
            <span className="text-slate-400">{!configured ? 'اتصال تنظیم نشده' : meError ? 'خطا در اتصال' : me ? 'متصل' : 'در حال اتصال…'}</span>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className={clsx('mx-auto p-6 lg:p-8', page === 'subs' ? 'flex h-full max-w-[1600px] flex-col' : 'max-w-[1400px]')}>
          {page === 'dashboard' && <Dashboard />}
          {page === 'subs' && <div className="min-h-[560px] flex-1"><Subscriptions /></div>}
          {page === 'plans' && <Plans />}
          {page === 'settings' && <Settings />}
        </div>
      </main>

      {detailUser && <ServiceDetail key={detailUser} username={detailUser} onClose={() => openService(null)} />}
      {createOpen && <CreateSubscription onClose={() => setCreateOpen(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
