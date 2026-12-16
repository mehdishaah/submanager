import { LayoutDashboard, Layers, Settings as SettingsIcon, Users } from 'lucide-react';
import clsx from 'clsx';
import type { Page } from '@/store/AppContext';

export const TABS: { key: Page; label: string; icon: typeof Users }[] = [
  { key: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'subs', label: 'اشتراک‌ها', icon: Users },
  { key: 'plans', label: 'پلن‌ها', icon: Layers },
  { key: 'settings', label: 'تنظیمات', icon: SettingsIcon },
];

/** نوار پایین ۴ تب با رعایت ناحیه‌ی امن و حداقل ناحیه لمس ۴۴px */
export function TabBar({ page, onGo }: { page: Page; onGo: (p: Page) => void }) {
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur">
      <div className="grid grid-cols-4">
        {TABS.map(({ key, label, icon: I }) => (
          <button
            key={key}
            onClick={() => onGo(key)}
            aria-current={page === key ? 'page' : undefined}
            className={clsx('tap-44 flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition', page === key ? 'text-indigo-600' : 'text-slate-400 active:text-slate-600')}
          >
            <I className={clsx('size-5', page === key && 'drop-shadow-sm')} />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
