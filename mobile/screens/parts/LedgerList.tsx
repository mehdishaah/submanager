import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { Badge } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { listLedger } from '@/lib/db';
import { fmtDateTime, num, toman } from '@/lib/format';

const TYPE: Record<string, string> = {
  create: 'ساخت',
  upg_size: 'افزایش حجم',
  upg_time: 'افزایش مدت',
  renew: 'تمدید',
  delete: 'حذف',
  status: 'تغییر وضعیت',
  change_link: 'تغییر لینک',
};

/** سوابق عملیات یک اشتراک (فقط محلی) */
export function LedgerList({ username }: { username: string }) {
  const { version } = useApp();
  const rows = useMemo(() => listLedger(username, 50), [username, version]);
  const [open, setOpen] = useState(false);
  if (!rows.length) return null;
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 py-1 text-[13px] font-bold text-slate-800">
        <History className="size-4" />
        سوابق عملیات ({num(rows.length)})
      </button>
      {open && (
        <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-[11px]">
          {rows.map((r) => (
            <div key={r.id} className="px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400">{fmtDateTime(r.created_at)}</span>
                <Badge tone={r.status === 'success' ? 'green' : r.status === 'failed' ? 'red' : 'amber'}>
                  {r.status === 'success' ? 'موفق' : r.status === 'failed' ? 'ناموفق' : 'نامشخص'}
                </Badge>
                <b className="text-slate-700">{TYPE[r.type] ?? r.type}</b>
              </div>
              <div className="mt-0.5 leading-5 text-slate-600">{r.detail}</div>
              <div className="mt-0.5 flex flex-wrap gap-x-3">
                {r.cost ? <span className="text-rose-600">هزینه {toman(r.cost)}</span> : null}
                {r.sale ? <span className="text-emerald-600">فروش {toman(r.sale)}</span> : null}
                {r.refund ? <span className="text-sky-600">برگشت {toman(r.refund)}</span> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
