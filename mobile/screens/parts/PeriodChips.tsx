import { PeriodPicker } from '@/components/common';
import type { CustomRange, PeriodKey } from '@/lib/period';

/**
 * انتخاب بازه در موبایل: همان کامپوننت مشترک `PeriodPicker` (بدون تغییر) داخل
 * یک نوار قابل اسکرول افقی تا در صفحه‌های باریک هم کامل دیده شود.
 */
export function PeriodChips({
  value,
  onChange,
  custom,
  onCustom,
  keys,
}: {
  value: PeriodKey;
  onChange: (k: PeriodKey) => void;
  custom?: CustomRange;
  onCustom?: (c: CustomRange) => void;
  keys?: PeriodKey[];
}) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
      <div className="min-w-max">
        <PeriodPicker value={value} onChange={onChange} custom={custom} onCustom={onCustom} keys={keys} />
      </div>
    </div>
  );
}
