import type { ReactNode } from 'react';
import clsx from 'clsx';

/** قالبی برای همه‌ی صفحات موبایل: عنوان، اکشن‌های بالای صفحه و بدنه */
export function Screen({ title, subtitle, actions, children, className }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={clsx('space-y-4', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[11px] leading-5 text-slate-500">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
