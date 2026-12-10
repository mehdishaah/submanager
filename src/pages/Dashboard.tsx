import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, Boxes, CalendarClock, CheckCircle2, CircleSlash, Clock, Gauge, HardDrive, Layers, PlusCircle, RefreshCw, TimerOff, TrendingUp, Wallet } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Stat } from '../components/ui';
import { PeriodPicker, SalesChart } from '../components/common';
import { useApp } from '../store/AppContext';
import { cancelRefresh, runFullRefresh, runListSync, useRefreshState } from '../store/refresh';
import { allServices, listPending } from '../lib/db';
import { buildBuckets, currentTotals, periodStats } from '../lib/stats';
import { defaultCustom, getRange, type CustomRange, type PeriodKey } from '../lib/period';
import { daysLeftText, gbText, num, toman, fmtDateTime } from '../lib/format';

export default function Dashboard() {
  const { version, me, meError, meLoading, meAt, refreshMe, configured, go, openService, toast, setCreateOpen } = useApp();
  const rs = useRefreshState();
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [custom, setCustom] = useState<CustomRange>(defaultCustom);

  useEffect(() => {
    if (!configured) return;
    // me فقط هنگام شروع برنامه / دکمه «به‌روزرسانی» / تنظیمات گرفته می‌شود؛ اینجا از داده ذخیره‌شده استفاده می‌شود
    void runListSync(90);
  }, [configured]);

  const all = useMemo(() => allServices(true), [version]);
  const pending = useMemo(() => listPending(), [version]);
  const totals = useMemo(() => currentTotals(all), [all]);
  const range = useMemo(() => getRange(period, custom), [period, custom]);
  const stats = useMemo(() => periodStats(all, range), [all, range]);
  const buckets = useMemo(() => buildBuckets(all, range), [all, range]);
  const bd = buckets.length ? buckets[0].end - buckets[0].start : 86400;
  const unitLabel = bd <= 3700 ? 'ساعتی' : bd <= 90000 ? 'روزانه' : 'ماهانه';

  const doRefresh = async () => {
    const r = await runFullRefresh();
    void refreshMe();
    if (r) toast(r.failed ? 'warn' : 'success', `${num(r.updated)} اشتراک به‌روز شد${r.failed ? `، ${num(r.failed)} مورد ناموفق` : ''}${r.cancelled ? ' (متوقف شد)' : ''}.`);
  };

  if (!configured) {
    return (
      <div className="mx-auto max-w-xl pt-16">
        <Card className="p-8">
          <EmptyState
            icon={<Wallet className="size-8" />}
            title="ابتدا اتصال به API را تنظیم کنید"
            hint="آدرس API و کلید دسترسی را از بخش «دسترسی وبسرویس» ربات بردارید و در تنظیمات وارد کنید."
            action={<Button variant="primary" onClick={() => go('settings')}>رفتن به تنظیمات</Button>}
          />
        </Card>
      </div>
    );
  }

  const progress = rs.running && rs.mode === 'full' && rs.total > 0 ? Math.round((rs.done / rs.total) * 100) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">داشبورد</h1>
          <p className="mt-1 text-sm text-slate-500">خلاصه وضعیت حساب، اشتراک‌ها و فروش شما</p>
        </div>
        <div className="flex items-center gap-2">
          {rs.running && rs.mode === 'full' && <Button size="sm" variant="ghost" onClick={cancelRefresh}>توقف</Button>}
          <Button icon={<RefreshCw className={`size-4 ${rs.running ? 'animate-spin' : ''}`} />} onClick={doRefresh} disabled={rs.running}>
            {progress != null ? `در حال به‌روزرسانی ${num(progress)}٪` : rs.running ? 'در حال همگام‌سازی…' : 'به‌روزرسانی'}
          </Button>
          <Button variant="primary" icon={<PlusCircle className="size-4" />} onClick={() => setCreateOpen(true)}>ساخت اشتراک</Button>
        </div>
      </div>

      {meError && <Alert tone="red">{meError}</Alert>}
      {rs.error && <Alert tone="amber">همگام‌سازی کامل نشد: {rs.error}</Alert>}
      {pending.length > 0 && (
        <Alert tone="amber">
          <div className="flex items-center justify-between gap-3">
            <span><AlertTriangle className="me-2 inline size-4" />{num(pending.length)} درخواست ساخت اشتراک با نتیجه نامشخص دارید. برای جلوگیری از اشتراک تکراری، ابتدا آن‌ها را بررسی کنید.</span>
            <Button size="sm" onClick={() => go('subs')}>بررسی</Button>
          </div>
        </Alert>
      )}

      {/* کارت‌های وضعیت */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat label="موجودی کیف پول API" icon={<Wallet className="size-5" />} tone="emerald" value={me ? toman(me.balance) : meLoading ? '…' : '—'} sub={meAt ? `به‌روز: ${fmtDateTime(meAt)}` : undefined} />
        <Stat label="تعداد اشتراک‌ها" icon={<Boxes className="size-5" />} value={num(totals.total)} sub={me?.services ? `طبق API: ${num(me.services.total)}` : undefined} />
        <Stat label="فعال" icon={<CheckCircle2 className="size-5" />} tone="emerald" value={num(totals.active + totals.onHold)} sub={totals.onHold ? `${num(totals.onHold)} در انتظار اتصال` : undefined} />
        <Stat label="منقضی" icon={<TimerOff className="size-5" />} tone="rose" value={num(totals.expired)} />
        <Stat label="غیرفعال / اتمام حجم" icon={<CircleSlash className="size-5" />} tone="amber" value={`${num(totals.disabled)} / ${num(totals.limited)}`} />
        <Stat label="مجموع مصرف فعلی" icon={<Gauge className="size-5" />} tone="violet" value={gbText(totals.usedBytes)} sub="مقدار فعلی همه اشتراک‌ها" />
      </div>

      {/* فروش و سود */}
      <Card className="p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><BarChart3 className="size-5" /></div>
            <div>
              <h2 className="font-bold text-slate-900">فروش و سود</h2>
              <p className="text-xs text-slate-500">بر اساس تاریخ ساخت اشتراک‌ها (شامل اشتراک‌های قبلی)</p>
            </div>
          </div>
          <PeriodPicker value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <MiniStat label="تعداد فروش" value={num(stats.paidCount)} sub={[stats.testCount ? `+ ${num(stats.testCount)} تست` : '', stats.deletedCount ? `${num(stats.deletedCount)} حذف‌شده جدا` : ''].filter(Boolean).join(' · ') || undefined} />
          <MiniStat label="مجموع فروش" value={toman(stats.sales)} />
          <MiniStat label="هزینه ساخت" value={toman(stats.cost)} />
          <MiniStat label="سود خالص" value={toman(stats.profit)} tone={stats.profit < 0 ? 'rose' : 'emerald'} />
          <MiniStat label="کل حجم فروخته‌شده" value={gbText(stats.soldBytes, 1)} sub={stats.unlimitedCount ? `+ ${num(stats.unlimitedCount)} نامحدود` : undefined} />
          <MiniStat label="کل روز ساخته‌شده" value={`${num(stats.days)} روز`} />
        </div>
        {stats.deletedCount > 0 && (
          <p className="mt-3 text-xs leading-6 text-slate-500">
            فروش، هزینه و سود بالا شامل <b className="text-slate-700">{num(stats.deletedCount)} اشتراک حذف‌شده</b> هم هست (هزینه ساخت و قیمت فروش آن‌ها در حسابداری می‌ماند) ولی در «تعداد» و شمارنده‌ها نیستند.
            {stats.deletedRefundKnown > 0 && <> مبلغ برگشتی از حذف‌ها به کیف پول: <b className="text-sky-700">{toman(stats.deletedRefund)}</b> (فقط اطلاع؛ در سود لحاظ نشده است).</>}
          </p>
        )}
        {stats.unrecorded > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-700">
            <AlertTriangle className="size-3.5" />
            {num(stats.unrecorded)} اشتراک این بازه اطلاعات مالی کامل ندارد (ثبت‌نشده) و در جمع فروش/سود لحاظ نشده است. می‌توانید در جزئیات هر اشتراک ثبت کنید.
          </p>
        )}
        <div className="mt-6">
          <SalesChart buckets={buckets} unitLabel={unitLabel} />
        </div>
      </Card>

      {/* نزدیک به پایان */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><CalendarClock className="size-5" /></div>
            <div>
              <h2 className="font-bold text-slate-900">اشتراک‌های نزدیک به پایان</h2>
              <p className="text-xs text-slate-500">سه روز یا کمتر تا پایان زمان</p>
            </div>
          </div>
          <Badge tone={totals.expiringSoon.length ? 'amber' : 'gray'}>{num(totals.expiringSoon.length)} اشتراک</Badge>
        </div>
        {totals.expiringSoon.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-6 text-sm text-slate-500"><Clock className="size-4" /> اشتراکی در سه روز آینده منقضی نمی‌شود.</div>
        ) : (
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {totals.expiringSoon.map((s) => (
              <button key={s.username} onClick={() => openService(s.username)} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-start transition hover:border-amber-300 hover:bg-amber-50/40">
                <div className="min-w-0">
                  <div className="ltr truncate font-mono text-sm font-bold text-slate-800">{s.username}</div>
                  <div className="truncate text-xs text-slate-500">{s.customer || 'بدون نام مشتری'}</div>
                </div>
                <div className="text-end">
                  <Badge tone="amber">{daysLeftText(s.expire)}</Badge>
                  <div className="mt-1 text-[11px] text-slate-400">مصرف: {gbText(s.used_traffic, 1)}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {me && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-1 text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><Layers className="size-3.5" /> هر گیگ: {toman(me.prices.per_gb)}</span>
          <span className="flex items-center gap-1.5"><TrendingUp className="size-3.5" /> هر روز: {toman(me.prices.per_day)}</span>
          <span className="flex items-center gap-1.5"><HardDrive className="size-3.5" /> هزینه تست: {toman(me.prices.test)}</span>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'rose' | 'emerald' }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 truncate text-[17px] font-extrabold tabular-nums ${tone === 'rose' ? 'text-rose-600' : tone === 'emerald' ? 'text-emerald-600' : 'text-slate-900'}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}
