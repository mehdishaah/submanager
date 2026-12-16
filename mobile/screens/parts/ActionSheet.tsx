import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Alert, Button, Field, NumberInput } from '@/components/ui';
import { Sheet } from '../../ui/Sheet';
import { useApp } from '@/store/AppContext';
import { ApiError } from '@/lib/api';
import { costFor } from '@/lib/pricing';
import { changeSubLink, deleteService, renewService, setServiceStatus, upgradeSize, upgradeTime, verifyService, type Outcome } from '@/lib/ops';
import { fmtDate, fmtDateTime, gbText, num, toman } from '@/lib/format';
import type { Svc } from '@/lib/db';

export type ActionKey = 'size' | 'time' | 'renew' | 'delete' | 'link' | 'status';

const TITLES: Record<ActionKey, string> = {
  size: 'افزایش حجم',
  time: 'افزایش مدت',
  renew: 'تمدید اشتراک',
  delete: 'حذف اشتراک',
  link: 'تغییر لینک اشتراک',
  status: 'تغییر وضعیت اشتراک',
};

/** شیت عملیات اشتراک — همه از توابع src/lib/ops.ts استفاده می‌کنند (هیچ درخواست دستی) */
export function ActionSheet({ s, action, onClose, onDeleted }: { s: Svc; action: ActionKey; onClose: () => void; onDeleted: () => void }) {
  const { me, pricing, refreshMe } = useApp();
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<Outcome | null>(null);
  const [verified, setVerified] = useState<string | null>(null);
  const [gig, setGig] = useState<number | null>(me?.limits.min_add_gig ?? 1);
  const [day, setDay] = useState<number | null>(me?.limits.min_add_day ?? 1);
  const [rGig, setRGig] = useState<number | null>(s.unlimited ? 0 : Math.round(((s.data_limit || 0) / 1073741824) * 100) / 100 || 10);
  const [rDay, setRDay] = useState<number | null>(30);
  const [sale, setSale] = useState<number | null>(null);
  const [removeSale, setRemoveSale] = useState(false);

  // هزینه عملیات با قیمت‌های ذخیره‌شده و بدون هیچ درخواست شبکه محاسبه می‌شود
  const perDay = s.unlimited ? pricing.prices.unlimited_per_day : pricing.prices.per_day;
  const est = (() => {
    if (action === 'size' && gig) return Math.round(gig * pricing.prices.per_gb);
    if (action === 'time' && day) return Math.round(day * perDay);
    if (action === 'renew' && rGig != null && rDay) return costFor(pricing, rGig, rDay);
    return null;
  })();

  const validation = (() => {
    if (action === 'size') {
      if (!gig || gig <= 0) return 'مقدار حجم را وارد کنید.';
      if (me && gig < me.limits.min_add_gig) return `حداقل افزایش حجم ${num(me.limits.min_add_gig)} گیگ است.`;
    }
    if (action === 'time') {
      if (!day || day <= 0) return 'تعداد روز را وارد کنید.';
      if (me && day < me.limits.min_add_day) return `حداقل افزایش مدت ${num(me.limits.min_add_day)} روز است.`;
    }
    if (action === 'renew') {
      if (rGig == null || !rDay) return 'حجم و مدت را وارد کنید.';
      if (rGig === 0 && me && !me.limits.unlimited_enabled) return 'نامحدود برای این ربات فعال نیست.';
      if (rGig > 0 && me && rGig < me.limits.min_gig) return `حداقل حجم ${num(me.limits.min_gig, 2)} گیگ است.`;
    }
    return null;
  })();

  const run = async () => {
    setBusy(true);
    let r: Outcome;
    switch (action) {
      case 'size': r = await upgradeSize(s.username, gig!, sale); break;
      case 'time': r = await upgradeTime(s.username, day!, sale); break;
      case 'renew': r = await renewService(s.username, rGig!, rDay!, sale); break;
      case 'delete': r = await deleteService(s.username, removeSale); break;
      case 'link': r = await changeSubLink(s.username); break;
      default: r = await setServiceStatus(s.username, s.status === 'disabled' ? 'active' : 'disabled');
    }
    setBusy(false);
    setOut(r);
  };

  const verify = async () => {
    setBusy(true);
    try {
      const v = await verifyService(s.username);
      setVerified(v ? `وضعیت فعلی در API: ${v.status} · حجم کل ${gbText(v.data_limit)} · پایان ${fmtDate(v.expire)}` : 'اشتراک در API پیدا نشد.');
    } catch (e) {
      setVerified(e instanceof ApiError ? e.message : 'بررسی ناموفق بود.');
    }
    void refreshMe();
    setBusy(false);
  };

  const close = () => {
    if (out?.status === 'success' && action === 'delete') onDeleted();
    onClose();
  };

  const title = action === 'status' ? (s.status === 'disabled' ? 'فعال‌سازی اشتراک' : 'غیرفعال‌سازی اشتراک') : TITLES[action];

  return (
    <Sheet
      open
      onClose={close}
      locked={busy}
      title={title}
      subtitle={<span className="ltr font-mono">{s.username}</span>}
      footer={
        out ? (
          <div className="flex gap-2">
            {out.status === 'unknown' && (
              <Button loading={busy} variant="primary" className="flex-1" onClick={verify}>
                بررسی وضعیت
              </Button>
            )}
            <Button className="flex-1" onClick={close}>
              بستن
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button onClick={close} disabled={busy} className="flex-1">
              انصراف
            </Button>
            <Button variant={action === 'delete' ? 'danger' : 'primary'} loading={busy} disabled={!!validation} onClick={run} className="flex-1">
              {action === 'delete' ? 'حذف قطعی' : 'تأیید و ارسال'}
            </Button>
          </div>
        )
      }
    >
      {out ? (
        <div className="space-y-2.5">
          <Alert tone={out.status === 'success' ? 'green' : out.status === 'failed' ? 'red' : 'amber'}>
            <b>{out.status === 'success' ? 'موفق: ' : out.status === 'failed' ? 'ناموفق: ' : 'نامشخص: '}</b>
            {out.message}
          </Alert>
          {out.extra?.map((x) => (
            <Alert key={x} tone="blue">
              {x}
            </Alert>
          ))}
          {out.status === 'success' && out.data && <ResultDetails action={action} data={out.data} />}
          {verified && <Alert tone="blue">{verified}</Alert>}
        </div>
      ) : (
        <div className="space-y-3.5">
          {action === 'size' && (
            <>
              <Field label="حجم اضافه (گیگ)" hint={me ? `حداقل ${num(me.limits.min_add_gig)} گیگ` : undefined}>
                <NumberInput value={gig} onChange={setGig} suffix="گیگ" />
              </Field>
              <SaleField sale={sale} setSale={setSale} />
            </>
          )}
          {action === 'time' && (
            <>
              <Field label="روز اضافه" hint={me ? `حداقل ${num(me.limits.min_add_day)} روز` : undefined}>
                <NumberInput value={day} onChange={setDay} suffix="روز" />
              </Field>
              <p className="text-[11px] leading-5 text-slate-500">طبق API، وضعیت اشتراک پس از افزایش مدت «فعال» می‌شود (حتی اگر دستی غیرفعال کرده باشید).</p>
              <SaleField sale={sale} setSale={setSale} />
            </>
          )}
          {action === 'renew' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="حجم جدید (گیگ)" hint={me?.limits.unlimited_enabled ? '۰ = نامحدود' : undefined}>
                  <NumberInput value={rGig} onChange={setRGig} suffix="گیگ" />
                </Field>
                <Field label="روز">
                  <NumberInput value={rDay} onChange={setRDay} suffix="روز" />
                </Field>
              </div>
              <Alert tone="amber">مصرف فعلی صفر می‌شود. برای اشتراک حجمی، حجم باقی‌مانده قبلی به حجم جدید اضافه می‌شود؛ برای اشتراک تست یا تبدیل حجمی به نامحدود، باقی‌مانده منتقل نمی‌شود.</Alert>
              <SaleField sale={sale} setSale={setSale} />
            </>
          )}
          {action === 'status' && (
            <p className="text-[13px] leading-6 text-slate-700">
              {s.status === 'disabled' ? 'اشتراک دوباره فعال می‌شود.' : 'اشتراک غیرفعال می‌شود و مشتری نمی‌تواند وصل شود؛ زمان و حجم سر جای خود می‌ماند.'}
            </p>
          )}
          {action === 'link' && <Alert tone="amber">لینک اشتراک و کانفیگ‌های قبلی باطل می‌شوند و مشتری باید لینک جدید را وارد کند. این عملیات هزینه ندارد.</Alert>}
          {action === 'delete' && (
            <>
              <Alert tone="red">
                <ShieldAlert className="me-1.5 inline size-4" />
                اشتراک برای همیشه از سرور حذف می‌شود و قابل بازگشت نیست.
              </Alert>
              <p className="text-[12px] leading-6 text-slate-600">
                ارزش حجم و زمان استفاده‌نشده طبق قوانین API به کیف پول برمی‌گردد (اشتراک تست و مبالغ ۵۰۰ تومان یا کمتر برگشت ندارد). <b>مبلغ دقیق فقط پس از حذف از پاسخ API نمایش و ثبت می‌شود.</b>
              </p>
              <p className="text-[11px] leading-5 text-slate-500">این اشتراک در «حذف‌شده‌ها» می‌ماند و هزینه ساخت، قیمت فروش و سودش در حسابداری حفظ می‌شود.</p>
              {(s.sale_price ?? 0) > 0 && (
                <label className="flex items-start gap-2 text-[12px] leading-6 text-slate-700">
                  <input type="checkbox" className="mt-1 size-4 accent-indigo-600" checked={removeSale} onChange={(e) => setRemoveSale(e.target.checked)} />
                  <span>فقط اگر وجه فروش را به مشتری پس داده‌اید: فروش این اشتراک ({toman(s.sale_price)}) از آمار صفر شود.</span>
                </label>
              )}
            </>
          )}
          {est != null && (
            <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-3 py-2.5 text-[13px]">
              <span className="text-indigo-900">هزینه طبق قیمت فعلی API</span>
              <b className="text-indigo-700">{toman(est)}</b>
            </div>
          )}
          {est != null && me && est > me.balance && <Alert tone="red">موجودی کیف پول ({toman(me.balance)}) کمتر از هزینه است.</Alert>}
          {validation && <p className="text-[11px] text-rose-600">{validation}</p>}
        </div>
      )}
    </Sheet>
  );
}

function SaleField({ sale, setSale }: { sale: number | null; setSale: (v: number | null) => void }) {
  return (
    <Field label="قیمت فروش این عملیات به مشتری (اختیاری)" hint="به قیمت فروش ثبت‌شده اشتراک اضافه می‌شود">
      <NumberInput money suffix="تومان" value={sale} onChange={setSale} placeholder="۰" />
    </Field>
  );
}

function ResultDetails({ action, data }: { action: ActionKey; data: Record<string, unknown> }) {
  const rows: [string, string][] = [];
  const n = (k: string) => (typeof data[k] === 'number' ? (data[k] as number) : null);
  if (action === 'delete') {
    if (n('return_price') != null) rows.push(['مبلغ برگشتی (API)', toman(n('return_price'))]);
    if (n('left_time_day') != null) rows.push(['روز باقی‌مانده', num(n('left_time_day'), 2)]);
    if (n('left_data_gig') != null) rows.push(['حجم باقی‌مانده', `${num(n('left_data_gig'), 2)} گیگ`]);
  } else {
    if (n('price') != null) rows.push(['مبلغ کسرشده (API)', toman(n('price'))]);
    if (n('new_exp')) rows.push(['انقضای جدید', fmtDateTime(n('new_exp'))]);
    if (n('new_size')) rows.push(['حجم کل جدید', gbText(n('new_size'))]);
    if (n('new_datalimit')) rows.push(['حجم کل جدید', gbText(n('new_datalimit'))]);
    if (typeof data.new_mode === 'string') rows.push(['وضعیت جدید', data.new_mode === 'active' ? 'فعال' : 'غیرفعال']);
    if (typeof data.new_sub_link === 'string') rows.push(['لینک جدید', data.new_sub_link]);
  }
  if (!rows.length) return null;
  return (
    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-[12px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2 px-3 py-1.5">
          <span className="text-slate-500">{k}</span>
          <b className={`selectable max-w-[60%] truncate ${k === 'لینک جدید' ? 'ltr text-[10px]' : ''}`}>{v}</b>
        </div>
      ))}
    </div>
  );
}
