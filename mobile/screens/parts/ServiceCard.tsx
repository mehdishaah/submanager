import { Badge, Progress } from '@/components/ui';
import { StatusBadge } from '@/components/common';
import { costEff, profitOf, saleEff } from '@/lib/stats';
import { daysLeftOf, fmtDate, gbText, num, toman } from '@/lib/format';
import type { Svc } from '@/lib/db';

/** کارت یک اشتراک در فهرست موبایل (معادل ردیف جدول دسکتاپ) */
export function ServiceCard({ s, del, onOpen }: { s: Svc; del?: boolean; onOpen: () => void }) {
  const total = s.unlimited ? null : s.data_limit;
  const pct = total ? (s.used_traffic / total) * 100 : 0;
  const dl = daysLeftOf(s.expire);
  const profit = profitOf(s);
  const sale = saleEff(s);
  const cost = costEff(s);
  return (
    <button onClick={onOpen} className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-start shadow-card active:bg-indigo-50/40">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="ltr truncate font-mono text-[13px] font-bold text-slate-900">{s.username}</div>
          <div className="mt-0.5 truncate text-[11px] text-slate-500">{s.customer || 'بدون نام مشتری'}</div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {del ? <Badge tone="red">حذف‌شده</Badge> : s.remote_missing ? <Badge tone="red">یافت نشد در API</Badge> : <StatusBadge s={s} />}
          <div className="flex gap-1">
            {s.is_test && <Badge tone="violet">تست</Badge>}
            {s.unlimited && <Badge tone="blue">نامحدود</Badge>}
          </div>
        </div>
      </div>

      <div className="mt-2.5">
        <div className="flex items-center justify-between text-[11px] tabular-nums">
          <span className="font-semibold text-slate-800">{gbText(s.used_traffic)}</span>
          <span className="text-slate-500">از {s.unlimited ? 'نامحدود' : gbText(s.data_limit)}</span>
        </div>
        <Progress className="my-1.5" value={pct} tone={pct > 90 ? 'rose' : pct > 70 ? 'amber' : 'indigo'} />
        <div className="flex items-center justify-between text-[10px] text-slate-500">
          <span>{s.unlimited ? 'بدون محدودیت حجم' : `باقی‌مانده: ${gbText(s.remaining ?? Math.max(0, s.data_limit - s.used_traffic))}`}</span>
          {s.plan_name && <span className="truncate">{s.plan_name}</span>}
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[10px] text-slate-500">
        {del ? (
          <span>حذف: {s.deleted_at ? fmtDate(s.deleted_at) : '—'}</span>
        ) : (
          <span>
            شروع {fmtDate(s.created_at)} · پایان {s.expire ? fmtDate(s.expire) : 'بدون تاریخ'}
            {dl != null && dl > 0 && <b className={dl <= 3 ? 'ms-1 font-semibold text-amber-600' : 'ms-1 font-normal text-slate-400'}>({num(Math.ceil(dl))} روز)</b>}
          </span>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
        <span className="text-slate-500">
          فروش: <b className="text-slate-800">{sale != null ? toman(sale) : 'ثبت‌نشده'}</b>
        </span>
        <span className="text-slate-500">
          هزینه: <b className="text-slate-800">{cost != null ? toman(cost) : 'ثبت‌نشده'}</b>
        </span>
        {del ? (
          <span className="text-slate-500">
            برگشت: <b className="text-sky-700">{s.refund != null ? toman(s.refund) : 'نامشخص'}</b>
          </span>
        ) : (
          <span className="text-slate-500">
            سود: <b className={profit != null && profit < 0 ? 'text-rose-600' : 'text-emerald-600'}>{profit != null ? toman(profit) : 'ثبت‌نشده'}</b>
          </span>
        )}
      </div>
    </button>
  );
}
