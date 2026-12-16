import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LayoutDashboard, Layers, Settings as SettingsIcon, Users, Zap } from 'lucide-react';
import clsx from 'clsx';

type Tab = 'dashboard' | 'subs' | 'plans' | 'settings';
const TABS: { key: Tab; label: string; icon: typeof Users }[] = [
  { key: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'subs', label: 'اشتراک‌ها', icon: Users },
  { key: 'plans', label: 'پلن‌ها', icon: Layers },
  { key: 'settings', label: 'تنظیمات', icon: SettingsIcon },
];

function TempShell() {
  const [tab, setTab] = useState<Tab>('dashboard');
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f3f5fa]">
      <header className="safe-top bg-gradient-to-l from-slate-900 to-indigo-950 text-white">
        <div className="flex h-14 items-center gap-3 px-4">
          <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600">
            <Zap className="size-4" />
          </div>
          <span className="text-sm font-extrabold">مدیریت اشتراک</span>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 text-center text-sm text-slate-500">
        <div>
          <div className="font-bold text-slate-700">{TABS.find((t) => t.key === tab)?.label}</div>
          <div className="mt-2">در حال ساخت…</div>
        </div>
      </main>
      <nav className="safe-bottom border-t border-slate-200 bg-white">
        <div className="grid grid-cols-4">
          {TABS.map(({ key, label, icon: I }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={clsx('tap-44 flex flex-col items-center justify-center gap-1 py-2 text-[11px]', tab === key ? 'text-indigo-600' : 'text-slate-400')}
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
      <TempShell />
    </StrictMode>,
  );
}
