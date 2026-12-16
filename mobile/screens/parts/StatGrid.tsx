import type { ReactNode } from 'react';

/** شبکه‌ی دو ستونی کارت‌های آمار (Stat از src/components/ui بدون تغییر استفاده می‌شود) */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2.5">{children}</div>;
}
