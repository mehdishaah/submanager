import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Inbox, PlusCircle, RefreshCw, Search } from 'lucide-react';
import { Alert, Button, Card, EmptyState, Input, Progress } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { cancelRefresh, runFullRefresh, runListSync, useRefreshState } from '@/store/refresh';
import { allServices, listPending, type Svc } from '@/lib/db';
import { costEff, effStatus, profitOf, saleEff, type EffStatus } from '@/lib/stats';
import { getRange, inRange, type PeriodKey } from '@/lib/period';
import { gbText, num, toman } from '@/lib/format';
import { Screen } from '../ui/Screen';
import { ServiceCard } from './parts/ServiceCard';
import { PendingBox } from './parts/PendingBox';
import { PeriodChips } from './parts/PeriodChips';
import { EmptyNotice } from './parts/EmptyNotice';

type Filter = 'all' | 'active' | 'disabled' | 'expired' | 'limited' | 'test' | 'paid' | 'deleted';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'همه' },
  { key: 'active', label: 'فعال' },
  { key: 'disabled', label: 'غیرفعال' },
  { key: 'expired', label: 'منقضی' },
  { key: 'limited', label: 'اتمام حجم' },
  { key: 'test', label: 'تست' },
  { key: 'paid', label: 'پولی' },
  { key: 'deleted', label: 'حذف‌شده‌ها' },
];
const PAGE = 50;

/** همان منطق فیلتر نسخه دسکتاپ (بدون تغییر در رفتار) */
function match(s: Svc, f: Filter): boolean {
  if (f === 'deleted') return !!s.deleted;
  if (s.deleted) return false;
  const e: EffStatus = effStatus(s);
  switch (f) {
    case 'active': return e === 'active' || e === 'on_hold';
    case 'disabled': return e === 'disabled';
    case 'expired': return e === 'expired';
    case 'limited': return e === 'limited';
    case 'test': return !!s.is_test;
    case 'paid': return !s.is_test;
    default: return true;
  }
}

export default function SubscriptionsScreen() {
  const { version, openService, setCreateOpen, configured, go, toast, refreshMe, ready } = useApp();
  const rs = useRefreshState();
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (configured) void runListSync(30);
  }, [configured]);

  const every = useMemo(() => allServices(true), [version, ready]);
  const all = useMemo(() => every.filter((s) => !s.deleted), [every]);
  const pending = useMemo(() => listPending(), [version, ready]);
  const range = useMemo(() => getRange(period), [period]);
  const inPeriod = useMemo(() => every.filter((s) => inRange(s.created_at, range)), [every, range]);
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.key, inPeriod.filter((s) => match(s, f.key)).length])) as Record<Filter, number>,
    [inPeriod],
  );
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return inPeriod.filter((s) => match(s, filter) && (!t || [s.username, s.customer, s.note, s.plan_name ?? ''].some((x) => x.toLowerCase().includes(t))));
  }, [inPeriod, filter, q]);
  useEffect(() => setPage(0), [filter, q, period]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice(page * PAGE, page * PAGE + PAGE);
  const usedFiltered = rows.reduce((a, s) => a + (s.used_traffic || 0), 0);
  const usedAll = all.reduce((a, s) => a + (s.used_traffic || 0), 0);
  const isDel = filter === 'deleted';
  const sum = rows.reduce(
    (a, s) => {
      const sale = saleEff(s);
      const c = costEff(s);
      const p = profitOf(s);
      return { sale: a.sale + (sale ?? 0), cost: a.cost + (c ?? 0), profit: a.profit + (p ?? 0), refund: a.refund + (s.refund ?? 0) };
    },
    { sale: 0, cost: 0, profit: 0, refund: 0 },
  );
  const progress = rs.running && rs.mode === 'full' && rs.total > 0 ? Math.round((rs.done / rs.total) * 100) : null;

  const doRefresh = async () => {
    const r = await runFullRefresh();
    void refreshMe();
    if (r) toast(r.failed ? 'warn' : 'success', `${num(r.updated)} اشتراک از API به‌روز شد${r.failed ? `، ${num(r.failed)} مورد ناموفق` : ''}${r.cancelled ? ' (متوقف شد)' : ''}.`);
  };

  if (!configured) {
    return (
      <EmptyNotice
        icon={<Inbox className="size-8" />}
        title="اتصال API تنظیم نشده است"
        hint="برای دیدن اشتراک‌ها ابتدا آدرس API و کلید را در تنظیمات وارد کنید."
        action={<Button variant="primary" onClick={() => go('settings')}>رفتن به تنظیمات</Button>}
      />
    );
  }

  return (
    <Screen title="اشتراک‌ها" subtitle="جدیدترین‌ها در بالا · روی هر کارت بزنید تا جزئیات و عملیات باز شود">
      <div className="flex items-center gap-2">
        {rs.running && rs.mode === 'full' && (
          <Button size="sm" variant="ghost" onClick={cancelRefresh}>
            توقف
          </Button>
        )}
        <Button className="flex-1" icon={<RefreshCw className={`size-4 ${rs.running ? 'animate-spin' : ''}`} />} onClick={doRefresh} disabled={rs.running}>
          {progress != null ? `${num(rs.done)} از ${num(rs.total)}` : rs.running ? 'در حال همگام‌سازی…' : 'به‌روزرسانی کامل'}
        </Button>
        <Button variant="primary" icon={<PlusCircle className="size-4" />} onClick={() => setCreateOpen(true)} disabled={rs.running}>
          ساخت
        </Button>
      </div>
      {progress != null && <Progress value={progress} />}
      {rs.error && <Alert tone="red">{rs.error}</Alert>}
      {pending.map((p) => <PendingBox key={p.id} p={p} />)}

      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input className="ps-9" placeholder="جست‌وجوی نام کاربری، مشتری یا توضیحات…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
        <div className="flex min-w-max gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`tap-44 rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${filter === f.key ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 active:bg-slate-200'}`}
            >
              {f.label} <span className={`ms-1 text-[10px] ${filter === f.key ? 'text-indigo-100' : 'text-slate-400'}`}>{num(counts[f.key])}</span>
            </button>
          ))}
        </div>
      </div>

      <PeriodChips value={period} onChange={setPeriod} keys={['today', 'week', 'month', 'all']} />

      {view.length === 0 ? (
        <Card className="p-2">
          <EmptyState
            icon={<Inbox className="size-8" />}
            title={all.length === 0 ? (rs.running ? 'در حال دریافت اشتراک‌ها…' : 'هنوز اشتراکی وجود ندارد') : 'موردی با این فیلتر پیدا نشد'}
            hint={all.length === 0 && !rs.running ? 'با دکمه «ساخت» اولین اشتراک را بسازید.' : undefined}
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {view.map((s) => (
            <ServiceCard key={s.username} s={s} del={isDel} onOpen={() => openService(s.username)} />
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
          <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)} icon={<ChevronRight className="size-4" />}>
            قبلی
          </Button>
          <span className="text-[11px] text-slate-500">
            صفحه {num(page + 1)} از {num(pageCount)}
          </span>
          <Button size="sm" variant="ghost" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)} icon={<ChevronLeft className="size-4" />}>
            بعدی
          </Button>
        </div>
      )}

      <Card className="p-3">
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="text-slate-500">
            تعداد: <b className="text-slate-800">{num(rows.length)}</b>
          </div>
          {isDel ? (
            <>
              <div className="text-slate-500">فروش: <b className="text-slate-800">{toman(sum.sale)}</b></div>
              <div className="text-slate-500">هزینه ساخت: <b className="text-slate-800">{toman(sum.cost)}</b></div>
              <div className="text-slate-500">سود: <b className={sum.profit < 0 ? 'text-rose-600' : 'text-emerald-600'}>{toman(sum.profit)}</b></div>
              <div className="text-slate-500">برگشت به کیف پول: <b className="text-sky-700">{toman(sum.refund)}</b></div>
            </>
          ) : (
            <>
              <div className="text-slate-500">مجموع مصرف (این فهرست): <b className="text-indigo-700">{gbText(usedFiltered)}</b></div>
              <div className="col-span-2 text-slate-500">مجموع مصرف همه اشتراک‌ها: <b className="text-indigo-700">{gbText(usedAll)}</b></div>
            </>
          )}
        </div>
      </Card>
    </Screen>
  );
}
