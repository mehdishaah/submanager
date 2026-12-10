import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import clsx from 'clsx';
import { Copy, Download } from 'lucide-react';
import { Badge, Button, Select } from './ui';
import { copyText, downloadBlob } from '../lib/platform';
import { effStatus, STATUS_FA, type Bucket } from '../lib/stats';
import type { Svc } from '../lib/db';
import { JALALI_MONTHS, dateToJalali, jalaliMonthLength } from '../lib/jalali';
import { PERIOD_LABELS, type CustomRange, type PeriodKey } from '../lib/period';
import { num } from '../lib/format';
import { useApp } from '../store/AppContext';

// ───────── وضعیت ─────────
const TONE = { active: 'green', on_hold: 'blue', disabled: 'gray', limited: 'amber', expired: 'red', unknown: 'gray' } as const;
export function StatusBadge({ s }: { s: Svc }) {
  const e = effStatus(s);
  return (
    <Badge tone={TONE[e]}>
      <span className={clsx('size-1.5 rounded-full', { active: 'bg-emerald-500', on_hold: 'bg-sky-500', disabled: 'bg-slate-400', limited: 'bg-amber-500', expired: 'bg-rose-500', unknown: 'bg-slate-400' }[e])} />
      {STATUS_FA[e]}
    </Badge>
  );
}

// ───────── QR و لینک اشتراک ─────────
export function QrPanel({ link, username, size = 168 }: { link: string; username: string; size?: number }) {
  const [url, setUrl] = useState('');
  const { toast } = useApp();
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(link, { width: 640, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } })
      .then((d) => alive && setUrl(d))
      .catch(() => alive && setUrl(''));
    return () => {
      alive = false;
    };
  }, [link]);
  const save = async () => {
    if (!url) return;
    const blob = await (await fetch(url)).blob();
    downloadBlob(blob, `${username}-qr.png`, 'image/png');
    toast('success', 'QR Code به‌صورت PNG ذخیره شد.');
  };
  const copy = async () => {
    const ok = await copyText(link);
    toast(ok ? 'success' : 'error', ok ? 'ساب‌لینک کپی شد.' : 'کپی انجام نشد.');
  };
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm" style={{ width: size + 22, height: size + 22 }}>
        {url ? <img src={url} width={size} height={size} alt="QR Code ساب‌لینک" className="rounded-lg" /> : <div className="animate-pulse rounded-lg bg-slate-100" style={{ width: size, height: size }} />}
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="soft" icon={<Download className="size-4" />} onClick={save}>ذخیره QR</Button>
        <Button size="sm" variant="soft" icon={<Copy className="size-4" />} onClick={copy}>کپی لینک</Button>
      </div>
    </div>
  );
}

// ───────── انتخاب بازه ─────────
function DateSel({ value, onChange }: { value: { y: number; m: number; d: number }; onChange: (v: { y: number; m: number; d: number }) => void }) {
  const cy = dateToJalali(new Date()).jy;
  const years = Array.from({ length: 8 }, (_, i) => cy - 6 + i);
  if (!years.includes(value.y)) years.push(value.y);
  const len = jalaliMonthLength(value.y, value.m);
  const set = (p: Partial<typeof value>) => {
    const n = { ...value, ...p };
    n.d = Math.min(n.d, jalaliMonthLength(n.y, n.m));
    onChange(n);
  };
  return (
    <div className="flex gap-1.5">
      <Select className="!h-9 !w-20 !px-2 text-[13px]" value={value.d} onChange={(e) => set({ d: +e.target.value })}>
        {Array.from({ length: len }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{num(d)}</option>)}
      </Select>
      <Select className="!h-9 !w-28 !px-2 text-[13px]" value={value.m} onChange={(e) => set({ m: +e.target.value })}>
        {JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </Select>
      <Select className="!h-9 !w-24 !px-2 text-[13px]" value={value.y} onChange={(e) => set({ y: +e.target.value })}>
        {years.sort().map((y) => <option key={y} value={y}>{num(y).replace(/٬/g, '')}</option>)}
      </Select>
    </div>
  );
}

export function PeriodPicker({ value, onChange, custom, onCustom, keys = ['today', 'week', 'month', 'all', 'custom'] }: {
  value: PeriodKey; onChange: (k: PeriodKey) => void; custom?: CustomRange; onCustom?: (c: CustomRange) => void; keys?: PeriodKey[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex rounded-xl bg-slate-100 p-1">
        {keys.map((k) => (
          <button
            key={k}
            onClick={() => onChange(k)}
            className={clsx('rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition', value === k ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
          >
            {PERIOD_LABELS[k]}
          </button>
        ))}
      </div>
      {value === 'custom' && custom && onCustom && (
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-500">
          از <DateSel value={custom.from} onChange={(from) => onCustom({ ...custom, from })} />
          تا <DateSel value={custom.to} onChange={(to) => onCustom({ ...custom, to })} />
        </div>
      )}
    </div>
  );
}

// ───────── نمودار فروش ─────────
export function SalesChart({ buckets, unitLabel }: { buckets: Bucket[]; unitLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0.0001, ...buckets.map((b) => b.soldGb));
  const total = buckets.reduce((s, b) => s + b.count, 0);
  const niceMax = (() => {
    const p = Math.pow(10, Math.floor(Math.log10(max)));
    const f = max / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  })();
  if (!total) {
    return <div className="grid h-56 place-items-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">در این بازه فروش (اشتراک پولی) ثبت نشده است</div>;
  }
  return (
    <div>
      <div className="mb-3 flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-indigo-200" /> حجم فروخته‌شده</span>
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-indigo-600" /> حجم مصرف‌شده (همان اشتراک‌ها)</span>
        <span className="ms-auto text-slate-400">{unitLabel} · عدد بالای ستون = تعداد فروش</span>
      </div>
      <div className="flex gap-2">
        <div className="relative mt-7 h-52 w-12 shrink-0 text-[10px] text-slate-400">
          {[1, 0.75, 0.5, 0.25, 0].map((f) => (
            <span key={f} className="absolute end-1 -translate-y-1/2 tabular-nums" style={{ top: `${(1 - f) * 100}%` }}>{num(niceMax * f, niceMax < 10 ? 1 : 0)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div className="relative mt-7" style={{ minWidth: buckets.length * 30 }}>
            <div className="relative flex h-52 items-stretch gap-1.5 border-b border-slate-200">
              {[0, 0.25, 0.5, 0.75].map((f) => <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-100" style={{ top: `${f * 100}%` }} />)}
              {buckets.map((b, i) => {
                const h = (b.soldGb / niceMax) * 100;
                const u = b.soldGb > 0 ? (b.usedGb / b.soldGb) * 100 : 0;
                return (
                  <div key={i} className="relative flex-1" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                    {b.count > 0 && (
                      <div className="absolute inset-x-0 bottom-0 flex justify-center" style={{ height: `${Math.max(h, 2)}%` }}>
                        <div className="relative w-full max-w-9 rounded-t-lg bg-indigo-200 bar-grow transition-colors hover:bg-indigo-300">
                          <div className="absolute inset-x-0 bottom-0 rounded-t-md bg-indigo-600" style={{ height: `${u}%` }} />
                          <span className="absolute -top-5 inset-x-0 text-center text-[11px] font-bold text-slate-600">{num(b.count)}</span>
                        </div>
                      </div>
                    )}
                    {hover === i && b.count > 0 && (
                      <div className="pointer-events-none absolute bottom-full z-10 mb-8 left-1/2 w-40 -translate-x-1/2 rounded-xl bg-slate-900 p-3 text-[11px] leading-5 text-white shadow-pop">
                        <div className="font-bold">{b.label}</div>
                        <div>تعداد فروش: {num(b.count)}</div>
                        <div>حجم فروخته‌شده: {num(b.soldGb, 1)} گیگ</div>
                        <div>مصرف فعلی: {num(b.usedGb, 1)} گیگ</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-1.5 flex gap-1.5">
              {buckets.map((b, i) => (
                <div key={i} className="flex-1 truncate text-center text-[10px] text-slate-500" title={b.label}>{b.label}</div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
