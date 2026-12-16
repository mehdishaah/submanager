import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { Button, Card, Field, Input, NumberInput, Select, Textarea } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { listPlans, patchService, type Svc } from '@/lib/db';
import { autoCostOf, costFor } from '@/lib/pricing';
import { GB, gbText, num, toman } from '@/lib/format';
import { totalDays } from '@/lib/stats';

/** فرم اطلاعات محلی اشتراک (مشتری، پلن، فروش، هزینه) — منطق عیناً مثل نسخه دسکتاپ */
export function EditForm({ s }: { s: Svc }) {
  const { toast, confirm, pricing } = useApp();
  const plans = useMemo(() => listPlans(), []);
  const initialPlan = s.plan_id != null ? String(s.plan_id) : s.plan_name === 'سفارشی' ? 'custom' : s.plan_name ? 'legacy' : '';
  const [customer, setCustomer] = useState(s.customer);
  const [note, setNote] = useState(s.note);
  const [planId, setPlanId] = useState<string>(initialPlan);
  const [sale, setSale] = useState<number | null>(s.sale_price);
  const [cost, setCost] = useState<number | null>(s.cost);
  const [cGig, setCGig] = useState<number | null>(s.unlimited ? 0 : Math.round(((s.data_limit || 0) / GB) * 100) / 100 || null);
  const [cDay, setCDay] = useState<number | null>(totalDays(s) || null);

  const planName = () => (planId === 'legacy' ? s.plan_name : planId === 'custom' ? 'سفارشی' : plans.find((p) => String(p.id) === planId)?.name ?? null);
  const dirty = customer !== s.customer || note !== s.note || planName() !== s.plan_name || sale !== s.sale_price || cost !== s.cost;
  /** هزینه‌ی ثبت‌شده‌ی واقعی (از API/دستی) با عوض‌کردن پلن بازنویسی نمی‌شود */
  const costReplaceable = s.cost == null || s.cost_src == null || s.cost_src === 'auto' || s.cost_src === 'estimated';

  const autoFor = (id: string, g: number | null, d: number | null): number | null => {
    if (s.is_test) return pricing.prices.test;
    if (id === 'custom') return g != null && d ? costFor(pricing, g, d) : null;
    const p = plans.find((x) => String(x.id) === id);
    if (p) return costFor(pricing, p.gig, p.day);
    return autoCostOf(s, pricing);
  };

  const onPlan = (v: string) => {
    setPlanId(v);
    const p = plans.find((x) => String(x.id) === v);
    if (p && sale == null) setSale(p.price);
    if (v === 'legacy' || v === '') return;
    if (costReplaceable) {
      const c = autoFor(v, cGig, cDay);
      if (c != null) setCost(c);
    }
  };
  const onCustom = (g: number | null, d: number | null) => {
    setCGig(g);
    setCDay(d);
    if (costReplaceable) {
      const c = autoFor('custom', g, d);
      if (c != null) setCost(c);
    }
  };
  const recompute = () => {
    const c = autoFor(planId, cGig, cDay) ?? autoCostOf(s, pricing);
    if (c == null) return toast('warn', 'برای محاسبه خودکار، حجم و مدت اشتراک معلوم نیست.');
    setCost(c);
  };

  const save = async () => {
    const changesMoney = (s.sale_price != null && sale !== s.sale_price) || (s.cost != null && cost !== s.cost);
    if (changesMoney) {
      const ok = await confirm({ title: 'تغییر اطلاعات مالی', body: 'مبلغ ثبت‌شده قبلی تغییر می‌کند و در آمار داشبورد اثر می‌گذارد. ادامه می‌دهید؟', confirmText: 'بله، تغییر بده' });
      if (!ok) return;
    }
    const p = plans.find((x) => String(x.id) === planId);
    const autoSame = cost != null && cost === autoFor(planId, cGig, cDay) && costReplaceable;
    patchService(s.username, {
      customer: customer.trim(),
      note: note.trim(),
      plan_id: p ? p.id : planId === 'legacy' ? s.plan_id : null,
      plan_name: planName(),
      sale_price: sale,
      cost,
      cost_src: cost !== s.cost ? (cost == null ? null : autoSame ? 'auto' : 'manual') : s.cost_src,
    });
    toast('success', 'اطلاعات ذخیره شد.');
  };

  const profit = sale != null && cost != null ? sale - cost : s.is_test && cost != null ? -cost : null;
  const srcLabel =
    s.cost_src === 'api' ? 'ثبت‌شده از پاسخ API'
    : s.cost_src === 'estimated' ? 'محاسبه با قیمت‌های ذخیره‌شده'
    : s.cost_src === 'auto' ? 'محاسبه خودکار'
    : s.cost_src === 'balance' ? 'از تفاوت موجودی'
    : s.cost_src === 'manual' ? 'ورود دستی'
    : null;

  return (
    <Card className="p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-bold text-slate-800">
          مشتری و اطلاعات مالی
          <span className="ms-1 text-[10px] font-normal text-slate-400">(فقط محلی)</span>
        </h3>
        {dirty && (
          <Button size="sm" variant="primary" icon={<Save className="size-4" />} onClick={save}>
            ذخیره
          </Button>
        )}
      </div>
      <div className="space-y-3">
        <Field label="نام مشتری">
          <Input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="مثلاً: علی رضایی" />
        </Field>
        <Field label="نوع پلن" hint={s.is_test ? 'اشتراک تست: هزینه همیشه ثابت است' : 'با انتخاب پلن یا «سفارشی»، هزینه خودکار محاسبه می‌شود (قابل ویرایش)'}>
          <Select value={planId} onChange={(e) => onPlan(e.target.value)}>
            <option value="">بدون پلن</option>
            {s.plan_name && s.plan_id == null && s.plan_name !== 'سفارشی' && <option value="legacy">{s.plan_name} (ثبت‌شده)</option>}
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="custom">سفارشی (حجم و روز دلخواه)</option>
          </Select>
        </Field>
        {planId === 'custom' && !s.is_test && (
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="حجم (گیگ)" hint="۰ = نامحدود">
              <NumberInput value={cGig} onChange={(v) => onCustom(v, cDay)} suffix="گیگ" />
            </Field>
            <Field label="مدت (روز)">
              <NumberInput value={cDay} onChange={(v) => onCustom(cGig, v)} suffix="روز" />
            </Field>
          </div>
        )}
        <Field label="توضیحات">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="یادداشت دلخواه…" rows={2} />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="قیمت فروش">
            <NumberInput money suffix="تومان" value={sale} onChange={setSale} placeholder="ثبت‌نشده" />
          </Field>
          <Field label="هزینه ساخت" hint={s.cost == null && cost == null ? 'ثبت‌نشده' : srcLabel ? `منبع: ${srcLabel}` : undefined}>
            <NumberInput money suffix="تومان" value={cost} onChange={setCost} placeholder="ثبت‌نشده" />
          </Field>
        </div>
        <button type="button" onClick={recompute} className="text-[11px] text-indigo-600 underline-offset-2 active:underline">
          محاسبه خودکار هزینه با قیمت‌های تنظیمات
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
        <span className="text-slate-500">
          سود خالص: {profit != null ? <b className={profit < 0 ? 'text-rose-600' : 'text-emerald-600'}>{toman(profit)}</b> : <b className="text-slate-400">ثبت‌نشده</b>}
        </span>
        {s.fin_at && (
          <span className="text-slate-500">
            حجم/مدت هنگام ساخت: <b className="text-slate-800">{s.fin_gig === 0 ? 'نامحدود' : gbText(s.fin_gig! * GB, 2)} / {num(s.fin_day)} روز</b>
          </span>
        )}
        {s.deleted && (
          <span className="text-slate-500">
            برگشتی حذف: <b className="text-slate-800">{s.refund != null ? toman(s.refund) : 'نامشخص'}</b>
          </span>
        )}
      </div>
    </Card>
  );
}
