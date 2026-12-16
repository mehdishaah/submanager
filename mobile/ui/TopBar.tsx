import type { ReactNode } from 'react';
import { Zap } from 'lucide-react';
import clsx from 'clsx';
import { toman } from '@/lib/format';

export type ConnState = 'off' | 'error' | 'connecting' | 'ok';

const DOT: Record<ConnState, string> = {
  off: 'bg-slate-500',
  error: 'bg-rose-500',
  connecting: 'bg-amber-400 animate-pulse',
  ok: 'bg-emerald-400',
};
const LABEL: Record<ConnState, string> = {
  off: 'اتصال تنظیم نشده',
  error: 'خطا در اتصال',
  connecting: 'در حال اتصال…',
  ok: 'متصل',
};

/** نوار بالای موبایل: عنوان صفحه + وضعیت اتصال + چیپ موجودی */
export function TopBar({ title, subtitle, balance, state, right }: { title: string; subtitle?: string; balance?: number | null; state: ConnState; right?: ReactNode }) {
  return (
    <header className="safe-top sticky top-0 z-30 bg-gradient-to-l from-slate-900 to-indigo-950 text-white shadow-lg shadow-slate-900/20">
      <div className="flex h-14 items-center gap-3 px-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
          <Zap className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-extrabold leading-5">{title}</div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
            <span className={clsx('size-1.5 shrink-0 rounded-full', DOT[state])} />
            <span className="truncate">{subtitle ?? LABEL[state]}</span>
          </div>
        </div>
        {balance != null && (
          <div className="shrink-0 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-bold tabular-nums text-white">{toman(balance)}</div>
        )}
        {right}
      </div>
    </header>
  );
}

