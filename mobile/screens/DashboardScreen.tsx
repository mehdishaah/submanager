import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, Boxes, CalendarClock, CheckCircle2, CircleSlash, Clock, Gauge, HardDrive, Layers, PlusCircle, RefreshCw, TimerOff, TrendingUp, Wallet } from 'lucide-react';
import { Alert, Badge, Button, Card, Progress, Stat } from '@/components/ui';
import { SalesChart } from '@/components/common';
import { useApp } from '@/store/AppContext';
import { cancelRefresh, runFullRefresh, runListSync, useRefreshState } from '@/store/refresh';
import { allServices, listPending } from '@/lib/db';
import { buildBuckets, currentTotals, periodStats } from '@/lib/stats';
import { defaultCustom, getRange, type CustomRange, type PeriodKey } from '@/lib/period';
import { daysLeftText, fmtDateTime, gbText, num, toman } from '@/lib/format';
import { Screen } from '../ui/Screen';
import { PeriodChips } from './parts/PeriodChips';
import { MiniStat } from './parts/MiniStat';
import { StatGrid } from './parts/StatGrid';
import { EmptyNotice } from './parts/EmptyNotice';

export default function DashboardScreen() {
  const { version, me, meError, meLoading, meAt, refreshMe, configured, go, openService, toast, setCreateOpen } = useApp();
  const rs = useRefreshState();
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [custom, setCustom] = useState<CustomRange>(defaultCustom);

  useEffect(() => {
    if (!configured) return;
    // me فقط در شروع/به‌روزرسانی/تنظیمات گرفته می‌شود؛ این‌جا از داده ذخیره‌شده استفاده می‌شود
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
  const progress = rs.running && rs.mode === 'full' && rs.total > 0 ? Math.round((rs.done / rs.total) * 100) : null;

  const doRefresh = async () => {
    const r = await runFullRefresh();
    void refreshMe();
    if (r) toast(r.failed ? 'warn' : 'success', `${num(r.updated)} اشتراک به‌روز شد${r.failed ? `، ${num(r.failed)} مورد ناموفق` : ''}${r.cancelled ? ' (متوقف شد)' : ''}.`);
  };

  if (!configured) {
    return (
      <EmptyNotice
        icon={<Wallet className="size-8" />}
        title="ابتدا اتصال به API را تنظیم کنید"
        hint="آدرس API و کلید دسترسی را از بخش «دسترسی وب‌سرویس» ربات بردارید و در تنظیمات وارد کنید."
        action={<Button variant="primary" onClick={() => go('settings')}>رفتن به تنظیمات</Button>}
      />
    );
  }

  return (
    <Screen title="داشبورد" subtitle="خلاصه وضعیت حساب، اشتراک‌ها و فروش شما">
      <div className="flex items-center gap-2">
        {rs.running && rs.mode === 'full' && (
          <Button size="sm" variant="ghost" onClick={cancelRefresh}>
            توقف
          </Button>
        )}
        <Button className="flex-1" icon={<RefreshCw className={`size-4 ${rs.running ? 'animate-spin' : ''}`} />} onClick={doRefresh} disabled={rs.running}>
          {progress != null ? `به‌روزرسانی ${num(progress)}٪` : rs.running ? 'در حال همگام‌سازی…' : 'به‌روزرسانی'}
        </Button>
        <Button variant="primary" icon={<PlusCircle className="size-4" />} onClick={() => setCreateOpen(true)} disabled={rs.running}>
          ساخت
        </Button>
      </div>
      {progress != null && <Progress value={progress} />}

      {meError && <Alert tone="red">{meError}</Alert>}
      {rs.error && <Alert tone="amber">همگام‌سازی کامل نشد: {rs.error}</Alert>}
      {pending.length > 0 && (
        <Alert tone="amber">
          <div className="flex items-center justify-between gap-3">
            <span className="leading-6">
              <AlertTriangle className="me-1.5 inline size-4" />
              {num(pending.length)} درخواست ساخت با نتیجه نامشخص دارید؛ ابتدا بررسی کنید.
            </span>
            <Button size="sm" onClick={() => go('subs')}>
              بررسی
            </Button>
          </div>
        </Alert>
      )}

      <StatGrid>
        <Stat label="موجودی کیف پول API" icon={<Wallet className="size-5" />} tone="emerald" value={me ? toman(me.balance) : meLoading ? '…' : '—'} sub={meAt ? `به‌روز: ${fmtDateTime(meAt)}` : undefined} />
        <Stat label="تعداد اشتراک‌ها" icon={<Boxes className="size-5" />} value={num(totals.total)} sub={me?.services ? `طبق API: ${num(me.services.total)}` : undefined} />
        <Stat label="فعال" icon={<CheckCircle2 className="size-5" />} tone="emerald" value={num(totals.active + totals.onHold)} sub={totals.onHold ? `${num(totals.onHold)} در انتظار اتصال` : undefined} />
        <Stat label="منقضی" icon={<TimerOff className="size-5" />} tone="rose" value={num(totals.expired)} />
        <Stat label="غیرفعال / اتمام حجم" icon={<CircleSlash className="size-5" />} tone="amber" value={`${num(totals.disabled)} / ${num(totals.limited)}`} />
        <Stat label="مجموع مصرف فعلی" icon={<Gauge className="size-5" />} tone="violet" value={gbText(totals.usedBytes)} sub="مقدار فعلی همه اشتراک‌ها" />
      </StatGrid>

      <Card className="p-4">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <BarChart3 className="size-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900">فروش و سود</h2>
            <p className="text-[11px] leading-4 text-slate-500">بر اساس تاریخ ساخت اشتراک‌ها</p>
          </div>
        </div>

        <div className="mt-3">
          <PeriodChips value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <MiniStat label="تعداد فروش" value={num(stats.paidCount)} sub={[stats.testCount ? `+ ${num(stats.testCount)} تست` : '', stats.deletedCount ? `${num(stats.deletedCount)} حذف‌شده جدا` : ''].filter(Boolean).join(' · ') || undefined} />
          <MiniStat label="مجموع فروش" value={toman(stats.sales)} />
          <MiniStat label="هزینه ساخت" value={toman(stats.cost)} />
          <MiniStat label="سود خالص" value={toman(stats.profit)} tone={stats.profit < 0 ? 'rose' : 'emerald'} />
          <MiniStat label="کل حجم فروخته‌شده" value={gbText(stats.soldBytes, 1)} sub={stats.unlimitedCount ? `+ ${num(stats.unlimitedCount)} نامحدود` : undefined} />
          <MiniStat label="کل روز ساخته‌شده" value={`${num(stats.days)} روز`} />
        </div>

        {stats.deletedCount > 0 && (
          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            فروش/هزینه/سود بالا شامل <b className="text-slate-700">{num(stats.deletedCount)} اشتراک حذف‌شده</b> هم هست ولی در «تعداد» نیستند.
            {stats.deletedRefundKnown > 0 && (
              <>
                {' '}برگشت به کیف پول از حذف‌ها: <b className="text-sky-700">{toman(stats.deletedRefund)}</b>
              </>
            )}
          </p>
        )}
        {stats.unrecorded > 0 && (
          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-5 text-amber-700">
            <AlertTriangle className="mt-1 size-3.5 shrink-0" />
            <span>{num(stats.unrecorded)} اشتراک این بازه اطلاعات مالی کامل ندارد (ثبت‌نشده) و در جمع فروش/سود لحاظ نشده است.</span>
          </p>
        )}

        <div className="mt-4">
          <SalesChart buckets={buckets} unitLabel={unitLabel} />
        </div>
      </Card>

      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <CalendarClock className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">نزدیک به پایان</h2>
              <p className="text-[11px] text-slate-500">سه روز یا کمتر تا پایان زمان</p>
            </div>
          </div>
          <Badge tone={totals.expiringSoon.length ? 'amber' : 'gray'}>{num(totals.expiringSoon.length)} مورد</Badge>
        </div>
        {totals.expiringSoon.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-5 text-[13px] text-slate-500">
            <Clock className="size-4" /> اشتراکی در سه روز آینده منقضی نمی‌شود.
          </div>
        ) : (
          <div className="space-y-2">
            {totals.expiringSoon.map((s) => (
              <button
                key={s.username}
                onClick={() => openService(s.username)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-start active:border-amber-300 active:bg-amber-50/40"
              >
                <div className="min-w-0">
                  <div className="ltr truncate font-mono text-[13px] font-bold text-slate-800">{s.username}</div>
                  <div className="truncate text-[11px] text-slate-500">{s.customer || 'بدون نام مشتری'}</div>
                </div>
                <div className="shrink-0 text-end">
                  <Badge tone="amber">{daysLeftText(s.expire)}</Badge>
                  <div className="mt-1 text-[10px] text-slate-400">مصرف: {gbText(s.used_traffic, 1)}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {me && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 pb-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5"><Layers className="size-3.5" /> هر گیگ: {toman(me.prices.per_gb)}</span>
          <span className="flex items-center gap-1.5"><TrendingUp className="size-3.5" /> هر روز: {toman(me.prices.per_day)}</span>
          <span className="flex items-center gap-1.5"><HardDrive className="size-3.5" /> تست: {toman(me.prices.test)}</span>
        </div>
      )}
    </Screen>
  );
}
