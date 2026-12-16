/** کارت کوچک آمار (شبکه‌ی داشبورد) */
export function MiniStat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'rose' | 'emerald' }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`mt-0.5 truncate text-[15px] font-extrabold tabular-nums ${tone === 'rose' ? 'text-rose-600' : tone === 'emerald' ? 'text-emerald-600' : 'text-slate-900'}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-slate-400">{sub}</div>}
    </div>
  );
}
