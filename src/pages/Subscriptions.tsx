import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, PlusCircle, RefreshCw, Search, Inbox } from 'lucide-react';
import clsx from 'clsx';
import { Alert, Badge, Button, Card, EmptyState, Input, Progress } from '../components/ui';
import { PeriodPicker, StatusBadge } from '../components/common';
import { useApp } from '../store/AppContext';
import { cancelRefresh, runFullRefresh, runListSync, useRefreshState } from '../store/refresh';
import { allServices, listPending, type PendingCreate, type Svc } from '../lib/db';
import { costEff, effStatus, profitOf, type EffStatus } from '../lib/stats';
import { getRange, inRange, type PeriodKey } from '../lib/period';
import { daysLeftOf, fmtDate, gbText, num, toman, fmtDateTime } from '../lib/format';
import { checkPending, dismissPending, linkPending, type PendingCheck } from '../lib/ops';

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

function match(s: Svc, f: Filter): boolean {
  const e: EffStatus = effStatus(s);
  if (f === 'deleted') return !!s.deleted;
  if (s.deleted) return false;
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

const Unrec = () => <span className="text-xs text-slate-400">ثبت‌نشده</span>;

export default function Subscriptions() {
  const { version, openService, setCreateOpen, configured, go, toast, refreshMe } = useApp();
  const rs = useRefreshState();
  const [period, setPeriod] = useState<PeriodKey>('all');
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (configured) void runListSync(30);
  }, [configured]);

  const all = useMemo(() => allServices(true), [version]);
  const pending = useMemo(() => listPending(), [version]);
  const range = useMemo(() => getRange(period), [period]);
  const inPeriod = useMemo(() => all.filter((s) => inRange(s.created_at, range)), [all, range]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, inPeriod.filter((s) => match(s, f.key)).length])) as Record<Filter, number>, [inPeriod]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return inPeriod.filter((s) => match(s, filter) && (!t || [s.username, s.customer, s.note, s.plan_name ?? ''].some((x) => x.toLowerCase().includes(t))));
  }, [inPeriod, filter, q]);
  useEffect(() => setPage(0), [filter, q, period]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice(page * PAGE, page * PAGE + PAGE);
  const usedFiltered = rows.reduce((a, s) => a + (s.used_traffic || 0), 0);
  const usedAll = all.reduce((a, s) => a + (!s.deleted && !s.remote_missing ? s.used_traffic || 0 : 0), 0);

  const doRefresh = async () => {
    const r = await runFullRefresh();
    void refreshMe();
    if (r) toast(r.failed ? 'warn' : 'success', `${num(r.updated)} اشتراک از API به‌روز شد${r.failed ? `، ${num(r.failed)} مورد ناموفق` : ''}${r.cancelled ? ' (متوقف شد)' : ''}.`);
  };
  const progress = rs.running && rs.mode === 'full' && rs.total > 0 ? Math.round((rs.done / rs.total) * 100) : null;

  if (!configured) {
    return (
      <Card className="mx-auto mt-16 max-w-xl p-8">
        <EmptyState icon={<Inbox className="size-8" />} title="اتصال API تنظیم نشده است" hint="برای دیدن اشتراک‌ها ابتدا آدرس API و کلید را در تنظیمات وارد کنید." action={<Button variant="primary" onClick={() => go('settings')}>رفتن به تنظیمات</Button>} />
      </Card>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">اشتراک‌ها</h1>
          <p className="mt-1 text-sm text-slate-500">جدیدترین‌ها در بالا · برای دیدن جزئیات و عملیات روی هر ردیف کلیک کنید</p>
        </div>
        <div className="flex items-center gap-2">
          {rs.running && rs.mode === 'full' && <Button size="sm" variant="ghost" onClick={cancelRefresh}>توقف</Button>}
          <Button icon={<RefreshCw className={clsx('size-4', rs.running && 'animate-spin')} />} onClick={doRefresh} disabled={rs.running}>
            {progress != null ? `در حال به‌روزرسانی ${num(rs.done)} از ${num(rs.total)}` : rs.running ? 'در حال همگام‌سازی…' : 'به‌روزرسانی'}
          </Button>
          <Button variant="primary" icon={<PlusCircle className="size-4" />} onClick={() => setCreateOpen(true)}>ساخت اشتراک</Button>
        </div>
      </div>

      {progress != null && <Progress value={progress} />}
      {rs.error && <Alert tone="red">{rs.error}</Alert>}
      {pending.map((p) => <PendingBox key={p.id} p={p} />)}

      <Card className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative w-72 max-w-full">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input className="ps-9" placeholder="جست‌وجوی نام کاربری، مشتری یا توضیحات…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)} className={clsx('rounded-lg px-3 py-1.5 text-[13px] font-medium transition', filter === f.key ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
                {f.label} <span className={clsx('ms-1 text-[11px]', filter === f.key ? 'text-indigo-100' : 'text-slate-400')}>{num(counts[f.key])}</span>
              </button>
            ))}
          </div>
          <div className="ms-auto"><PeriodPicker value={period} onChange={setPeriod} keys={['today', 'week', 'month', 'all']} /></div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {view.length === 0 ? (
            <EmptyState icon={<Inbox className="size-8" />} title={all.length === 0 ? (rs.running ? 'در حال دریافت اشتراک‌ها…' : 'هنوز اشتراکی وجود ندارد') : 'موردی با این فیلتر پیدا نشد'} hint={all.length === 0 && !rs.running ? 'با دکمه «ساخت اشتراک» اولین اشتراک را بسازید.' : undefined} />
          ) : (
            <table className="w-full min-w-[1180px] text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs text-slate-500">
                <tr>
                  {['نام کاربری', 'مشتری / توضیحات', 'پلن', 'حجم (مصرف / کل)', 'شروع', 'پایان', 'وضعیت', 'فروش', 'هزینه خالص', 'برگشت', 'سود خالص'].map((h) => (
                    <th key={h} className="whitespace-nowrap px-3 py-3 text-start font-medium first:ps-5 last:pe-5">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {view.map((s) => <Row key={s.username} s={s} onOpen={() => openService(s.username)} />)}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-slate-200 bg-slate-50 px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <span className="text-slate-500">تعداد: <b className="text-slate-800">{num(rows.length)}</b></span>
            <span className="text-slate-500">مجموع مصرف فعلی (این فهرست): <b className="text-indigo-700">{gbText(usedFiltered)}</b></span>
            <span className="text-slate-500">مجموع مصرف فعلی همه اشتراک‌ها: <b className="text-indigo-700">{gbText(usedAll)}</b></span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)} icon={<ChevronRight className="size-4" />} />
            <span className="text-xs text-slate-500">صفحه {num(page + 1)} از {num(pageCount)}</span>
            <Button size="sm" variant="ghost" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)} icon={<ChevronLeft className="size-4" />} />
          </div>
        </div>
      </Card>
    </div>
  );
}

function Row({ s, onOpen }: { s: Svc; onOpen: () => void }) {
  const total = s.unlimited ? null : s.data_limit;
  const pct = total ? (s.used_traffic / total) * 100 : 0;
  const dl = daysLeftOf(s.expire);
  const profit = profitOf(s);
  const stale = s.remote_missing;
  return (
    <tr onClick={onOpen} className={clsx('cursor-pointer transition hover:bg-indigo-50/40', s.deleted && 'bg-rose-50/40')}>
      <td className="px-3 py-3 ps-5">
        <div className="ltr flex items-center gap-2 font-mono text-[13px] font-bold text-slate-900">
          {s.username}
        </div>
        <div className="mt-1 flex gap-1">
          {s.is_test ? <Badge tone="violet">تست</Badge> : null}
          {s.deleted ? <Badge tone="red">حذف‌شده</Badge> : null}
          {s.unlimited ? <Badge tone="blue">نامحدود</Badge> : null}
          {stale ? <Badge tone="red">یافت نشد در API</Badge> : null}
        </div>
      </td>
      <td className="max-w-56 px-3 py-3">
        <div className="truncate font-medium text-slate-800">{s.customer || <span className="text-slate-400">—</span>}</div>
        {s.note && <div className="truncate text-xs text-slate-500">{s.note}</div>}
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-slate-700">{s.plan_name || <span className="text-slate-400">—</span>}</td>
      <td className="w-52 px-3 py-3">
        <div className="flex justify-between text-xs tabular-nums">
          <span className="font-semibold text-slate-800">{gbText(s.used_traffic)}</span>
          <span className="text-slate-500">از {s.unlimited ? 'نامحدود' : gbText(s.data_limit)}</span>
        </div>
        <Progress className="my-1" value={pct} tone={pct > 90 ? 'rose' : pct > 70 ? 'amber' : 'indigo'} />
        <div className="text-[11px] text-slate-500">{s.unlimited ? 'بدون محدودیت حجم' : `باقی‌مانده: ${gbText(s.remaining ?? Math.max(0, s.data_limit - s.used_traffic))}`}</div>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-slate-600">{fmtDate(s.created_at)}</td>
      <td className="whitespace-nowrap px-3 py-3">
        <div className="text-slate-700">{s.expire ? fmtDate(s.expire) : 'بدون تاریخ'}</div>
        {dl != null && dl > 0 && <div className={clsx('text-[11px]', dl <= 3 ? 'font-semibold text-amber-600' : 'text-slate-400')}>{num(Math.ceil(dl))} روز مانده</div>}
      </td>
      <td className="px-3 py-3"><StatusBadge s={s} /></td>
      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{s.sale_price != null ? toman(s.sale_price) : <Unrec />}</td>
      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{costEff(s) != null ? toman(costEff(s)) : <Unrec />}</td>
      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{s.deleted ? toman(s.refund ?? 0) : '—'}</td>
      <td className="whitespace-nowrap px-3 py-3 pe-5 font-semibold tabular-nums">
        {profit != null ? <span className={profit < 0 ? 'text-rose-600' : 'text-emerald-600'}>{toman(profit)}</span> : <Unrec />}
      </td>
    </tr>
  );
}

// ───────── ساخت‌های نامشخص ─────────
function PendingBox({ p }: { p: PendingCreate }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<PendingCheck | null>(null);
  const check = async () => {
    setBusy(true);
    try {
      setRes(await checkPending(p));
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'بررسی ناموفق بود');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Alert tone="amber">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <b><AlertTriangle className="me-1.5 inline size-4" />ساخت اشتراک {p.is_test ? 'تست' : 'پولی'} با نتیجه نامشخص</b>
          <span className="ms-2 text-xs">({fmtDateTime(p.started_at)}{p.customer ? ` · ${p.customer}` : ''})</span>
          <div className="mt-1 text-xs">ارتباط حین ساخت قطع شد. برای جلوگیری از اشتراک تکراری، درخواست دوباره ارسال نمی‌شود؛ وضعیت را از API بررسی کنید.</div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="primary" loading={busy} onClick={check}>بررسی وضعیت</Button>
        </div>
      </div>
      {res && (
        <div className="mt-3 space-y-2 rounded-xl bg-white/70 p-3">
          {res.balanceDiff != null && <div className="text-xs">تغییر موجودی از زمان درخواست: <b>{toman(res.balanceDiff)}</b> کاهش {res.balanceDiff <= 0 && '(کاهشی دیده نشد)'}</div>}
          {res.candidates.length === 0 ? (
            <div className="text-xs">اشتراک جدیدی پیدا نشد؛ احتمالاً ساخته نشده است. (فهرست API ممکن است چند دقیقه دیرتر به‌روز شود؛ اگر موجودی هم کم نشده، مطمئن‌تر است.)</div>
          ) : (
            res.candidates.map((c) => (
              <div key={c.username} className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs">
                <span>اشتراک جدید: <b className="ltr inline-block font-mono">{c.username}</b> · {gbText(c.data_limit)} · {fmtDate(c.created_at)}</span>
                <Button size="sm" variant="success" onClick={() => { linkPending(p, c.username, res.candidates.length === 1 ? res.balanceDiff : null); toast('success', 'اشتراک به این درخواست متصل و اطلاعات مالی ثبت شد.'); }}>همین است؛ ثبت کن</Button>
              </div>
            ))
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={check} loading={busy}>بررسی مجدد</Button>
            <Button size="sm" variant="ghost" onClick={() => { dismissPending(p); toast('info', 'این درخواست بسته شد.'); }}>اشتراکی ساخته نشده؛ بستن</Button>
          </div>
        </div>
      )}
    </Alert>
  );
}
