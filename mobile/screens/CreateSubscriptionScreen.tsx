import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, ChevronRight, Copy, FlaskConical, Layers, SlidersHorizontal, Wallet } from 'lucide-react';
import { Alert, Badge, Button, Card, Field, Input, NumberInput, Textarea } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { getService, listPlans, type Plan, type Svc } from '@/lib/db';
import { costFor } from '@/lib/pricing';
import { createSubscription, type CreateOutcome } from '@/lib/ops';
import { copyText } from '../native/files';
import { fmtDateTime, gbText, num, toman } from '@/lib/format';
import { MobileQr } from './parts/MobileQr';

type Mode = 'paid' | 'test';

const KV = ({ k, v }: { k: string; v: string }) => (
  <div className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/70">
    <div className="text-[10px] text-slate-500">{k}</div>
    <div className="mt-0.5 truncate text-[12px] font-semibold text-slate-800">{v}</div>
  </div>
);

/** صفحه‌ی ساخت اشتراک (پولی/تست) + نمای نتیجه با QR */
export default function CreateSubscriptionScreen({ onClose }: { onClose: () => void }) {
  const { me, pricing, meLoading, refreshMe, version, go, confirm, toast, ready } = useApp();
  const plans = useMemo(() => listPlans(), [version, ready]);
  const [mode, setMode] = useState<Mode>('paid');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [gig, setGig] = useState<number | null>(null);
  const [day, setDay] = useState<number | null>(null);
  const [sale, setSale] = useState<number | null>(null);
  const [customer, setCustomer] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<CreateOutcome | null>(null);
  const [created, setCreated] = useState<Svc | null>(null);
  const [isCustom, setIsCustom] = useState(false);

  // قیمت‌ها از me ذخیره‌شده خوانده می‌شوند؛ فقط اگر هرگز دریافت نشده باشد یک بار گرفته می‌شود
  useEffect(() => {
    if (!me) void refreshMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickCustom = () => {
    setPlan(null);
    setIsCustom(true);
    setGig((g) => (isCustom ? g : null));
    setDay((d) => (isCustom ? d : null));
    setSale(null);
  };
  const pickPlan = (p: Plan) => {
    setIsCustom(false);
    setPlan(p);
    setGig(p.gig);
    setDay(p.day);
    setSale(p.price);
  };

  const L = pricing.limits;
  const err = (() => {
    if (mode === 'test') return L.test_enabled ? null : 'ساخت اشتراک تست در این ربات غیرفعال است.';
    if (!plan && !isCustom) return 'ابتدا یک پلن یا گزینه «سفارشی» را انتخاب کنید.';
    if (gig == null || day == null) return 'حجم و مدت را وارد کنید.';
    if (gig === 0) {
      if (!L.unlimited_enabled) return 'اشتراک نامحدود برای این ربات فعال نیست.';
    } else {
      if (gig < L.min_gig) return `حداقل حجم ${num(L.min_gig, 2)} گیگ است.`;
      if (gig > L.max_gig) return `حداکثر حجم ${num(L.max_gig)} گیگ است.`;
    }
    if (day < L.min_day || day > L.max_day) return `مدت باید بین ${num(L.min_day)} تا ${num(L.max_day)} روز باشد.`;
    return null;
  })();
  const testLeft = L.max_tests - L.tests_used;
  const testBlocked = mode === 'test' && (!L.test_enabled || testLeft <= 0);

  // محاسبه کاملاً محلی و آنی با قیمت‌های ذخیره‌شده (بدون درخواست شبکه)
  const cost = mode === 'test' ? pricing.prices.test : gig != null && day != null && !err ? costFor(pricing, gig, day) : null;
  const effSale = mode === 'test' ? sale ?? 0 : sale;
  const profit = cost != null && effSale != null ? effSale - cost : null;
  const custom = isCustom || (!!plan && (gig !== plan.gig || day !== plan.day));
  const notEnough = !!me && cost != null && cost > me.balance;

  const submit = async () => {
    if (cost == null) return;
    const ok = await confirm({
      title: mode === 'test' ? 'ساخت اشتراک تست' : 'تأیید ساخت اشتراک',
      confirmText: 'بله، بساز',
      body: `${mode === 'test' ? `اشتراک تست (${num(pricing.limits.test_gig, 2)} گیگ / ${num(pricing.limits.test_day)} روز)` : `اشتراک ${gig === 0 ? 'نامحدود' : `${num(gig, 2)} گیگ`} / ${num(day)} روز${custom ? ' (سفارشی)' : ''}${plan ? ` · پلن ${plan.name}` : ''}`} — مبلغ کسر از کیف پول: ${toman(cost)}. این عملیات مالی است.`,
    });
    if (!ok) return;
    setBusy(true);
    const r = await createSubscription({
      test: mode === 'test',
      gig: gig ?? 0,
      day: day ?? 0,
      customer: customer.trim(),
      note: note.trim(),
      plan: mode === 'paid' ? (isCustom ? { id: null, name: 'سفارشی' } : plan ? { id: plan.id, name: plan.name } : null) : null,
      sale: effSale,
    });
    setBusy(false);
    setOut(r);
    if (r.status === 'success' && r.username) setCreated(getService(r.username));
  };

  const Header = ({ title, onBack }: { title: string; onBack: () => void }) => (
    <header className="safe-top sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-2">
        <button onClick={onBack} aria-label="بازگشت" className="tap-44 grid size-10 place-items-center rounded-xl text-slate-500 active:bg-slate-100">
          <ChevronRight className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-bold text-slate-900">{title}</div>
          <div className="flex items-center gap-1 text-[10px] text-slate-500">
            <Wallet className="size-3" />
            {me ? `موجودی: ${toman(me.balance)}` : meLoading ? 'در حال دریافت اطلاعات حساب…' : 'اطلاعات حساب در دسترس نیست'}
          </div>
        </div>
      </div>
    </header>
  );

  // ───── نمای نتیجه ─────
  if (out) {
    const s = created;
    return (
      <div className="fixed inset-0 z-[36] overflow-y-auto bg-[#f3f5fa]">
        <Header title={out.status === 'success' ? 'اشتراک ساخته شد' : out.status === 'unknown' ? 'نتیجه ساخت نامشخص' : 'ساخت انجام نشد'} onBack={onClose} />
        <div className="space-y-3 p-3 pb-10">
          {out.status === 'success' && s ? (
            <>
              <Card className="space-y-3 p-3">
                <div className="flex items-center gap-2 text-emerald-600">
                  <CheckCircle2 className="size-5" />
                  <b className="text-[13px]">ساخت با موفقیت انجام شد</b>
                </div>
                {s.sub_link ? <MobileQr link={s.sub_link} username={s.username} /> : <Alert tone="amber">ساب‌لینک در پاسخ نبود.</Alert>}
                <div className="grid grid-cols-2 gap-2">
                  <KV k="نام کاربری" v={s.username} />
                  <KV k="نوع" v={s.is_test ? 'تست' : 'پولی'} />
                  <KV k="حجم" v={s.unlimited ? 'نامحدود' : gbText(s.data_limit)} />
                  <KV k="پایان" v={fmtDateTime(s.expire)} />
                  <KV k="هزینه ساخت (API)" v={toman(s.cost)} />
                  <KV k="قیمت فروش" v={s.sale_price != null ? toman(s.sale_price) : 'ثبت‌نشده'} />
                  {s.customer && <KV k="مشتری" v={s.customer} />}
                  {profit != null && <KV k="سود خالص" v={toman(profit)} />}
                </div>
                {s.sub_link && (
                  <div className="flex gap-2">
                    <input readOnly dir="ltr" value={s.sub_link} onFocus={(e) => e.target.select()} className="selectable h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[10px]" />
                    <Button size="sm" icon={<Copy className="size-4" />} onClick={async () => toast((await copyText(s.sub_link!)) ? 'success' : 'error', 'ساب‌لینک کپی شد.')}>
                      کپی
                    </Button>
                  </div>
                )}
              </Card>
              <Button className="w-full" variant="primary" onClick={onClose}>
                بستن
              </Button>
            </>
          ) : (
            <>
              <Alert tone={out.status === 'unknown' ? 'amber' : 'red'}>{out.message}</Alert>
              {out.status === 'unknown' ? (
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    variant="primary"
                    onClick={() => {
                      onClose();
                      go('subs');
                    }}
                  >
                    رفتن به بررسی وضعیت
                  </Button>
                  <Button className="flex-1" onClick={onClose}>
                    بستن
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={() => setOut(null)}>
                    بازگشت و اصلاح
                  </Button>
                  <Button className="flex-1" onClick={onClose}>
                    بستن
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[36] overflow-y-auto bg-[#f3f5fa]">
      <Header title="ساخت اشتراک جدید" onBack={onClose} />
      <div className="space-y-3 p-3 pb-28">
        {!me && (
          <Alert tone="amber">
            اطلاعات حساب هنوز دریافت نشده است؛ هزینه با قیمت‌های ثابت ({toman(pricing.prices.per_gb)} هر گیگ، {toman(pricing.prices.per_day)} هر روز، {toman(pricing.prices.test)} هر تست) محاسبه می‌شود.
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-2">
          {([['paid', 'اشتراک پولی', Layers], ['test', 'اشتراک تست', FlaskConical]] as const).map(([k, label, I]) => (
            <button
              key={k}
              onClick={() => setMode(k)}
              className={clsx('tap-44 inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium transition', mode === k ? 'bg-white text-indigo-700 shadow-card ring-1 ring-indigo-200' : 'bg-slate-100 text-slate-500')}
            >
              <I className="size-4" /> {label}
            </button>
          ))}
        </div>

        {mode === 'paid' ? (
          <>
            <Card className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-slate-700">
                  ۱. انتخاب پلن <span className="text-rose-500">*</span>
                </span>
                <button
                  className="text-[11px] text-indigo-600"
                  onClick={() => {
                    onClose();
                    go('plans');
                  }}
                >
                  مدیریت پلن‌ها
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {plans.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => pickPlan(p)}
                    className={clsx('rounded-xl border p-2.5 text-start transition', plan?.id === p.id && !isCustom ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white')}
                  >
                    <div className="truncate text-[12px] font-bold text-slate-900">{p.name}</div>
                    <div className="mt-0.5 text-[10px] text-slate-500">{p.gig === 0 ? 'نامحدود' : `${num(p.gig, 2)} گیگ`} · {num(p.day)} روز</div>
                    <div className="mt-0.5 text-[10px] font-semibold text-indigo-700">{toman(p.price)}</div>
                  </button>
                ))}
                <button
                  onClick={pickCustom}
                  className={clsx('rounded-xl border border-dashed p-2.5 text-start transition', isCustom ? 'border-violet-500 bg-violet-50' : 'border-slate-300 bg-white')}
                >
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-slate-900">
                    <SlidersHorizontal className="size-4 text-violet-600" /> سفارشی
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500">حجم و روز دلخواه</div>
                  <div className="mt-0.5 text-[10px] font-semibold text-violet-700">هزینه خودکار</div>
                </button>
              </div>
              {plans.length === 0 && <p className="mt-2 text-[10px] text-slate-500">پلنی تعریف نشده است؛ «سفارشی» را بزنید یا از «پلن‌ها» پلن بسازید.</p>}
            </Card>

            {(plan || isCustom) && (
              <Card className="p-3">
                <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-slate-700">
                  ۲. حجم و مدت {custom && <Badge tone="violet">سفارشی</Badge>}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="حجم (گیگ)" hint={`${L.unlimited_enabled ? '۰ = نامحدود · ' : ''}${num(L.min_gig, 2)} تا ${num(L.max_gig)}`}>
                    <NumberInput value={gig} onChange={setGig} suffix="گیگ" />
                  </Field>
                  <Field label="مدت (روز)" hint={`${num(L.min_day)} تا ${num(L.max_day)}`}>
                    <NumberInput value={day} onChange={setDay} suffix="روز" />
                  </Field>
                </div>
                {plan && custom && (
                  <button className="mt-2 text-[11px] text-indigo-600" onClick={() => pickPlan(plan)}>
                    بازگشت به مقادیر پیش‌فرض پلن
                  </button>
                )}
                {err && <p className="mt-1.5 text-[11px] text-rose-600">{err}</p>}
              </Card>
            )}
          </>
        ) : (
          <Card className="space-y-2.5 bg-violet-50/50 p-3">
            {!L.test_enabled ? <Alert tone="red">ساخت اشتراک تست در این ربات غیرفعال است.</Alert> : testLeft <= 0 ? <Alert tone="red">سقف تعداد تست‌ها پر شده است.</Alert> : null}
            <div className="grid grid-cols-3 gap-2 text-center">
              <KV k="حجم تست" v={`${num(L.test_gig, 2)} گیگ`} />
              <KV k="مدت تست" v={`${num(L.test_day)} روز`} />
              <KV k="هزینه تست" v={toman(pricing.prices.test)} />
            </div>
            <p className="text-[10px] leading-5 text-slate-500">
              حجم، مدت و هزینه تست ثابت است و از API خوانده می‌شود · استفاده‌شده: {num(L.tests_used)} از {num(L.max_tests)}
            </p>
          </Card>
        )}


        {(mode === 'test' || plan || isCustom) && (
          <>
            <Card className="p-3">
              <div className="mb-2 text-[12px] font-medium text-slate-700">{mode === 'paid' ? '۳. ' : '۱. '}مبلغ فروش و سود</div>
              <Field label={mode === 'test' ? 'قیمت فروش (اختیاری)' : 'قیمت فروش'}>
                <NumberInput money suffix="تومان" value={sale} onChange={setSale} placeholder={mode === 'test' ? '۰' : 'ثبت‌نشده'} />
              </Field>
              <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center">
                <div>
                  <div className="text-[10px] text-slate-500">هزینه ساخت</div>
                  <div className="mt-0.5 text-[12px] font-bold tabular-nums">{toman(cost)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">فروش</div>
                  <div className="mt-0.5 text-[12px] font-bold tabular-nums">{effSale != null ? toman(effSale) : '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">سود تخمینی</div>
                  <div className={clsx('mt-0.5 text-[12px] font-bold tabular-nums', profit != null && (profit < 0 ? 'text-rose-600' : 'text-emerald-600'))}>{profit != null ? toman(profit) : '—'}</div>
                </div>
              </div>
              {mode === 'paid' && sale == null && <p className="mt-1.5 text-[10px] text-slate-500">اگر قیمت فروش را وارد نکنید، فروش و سود این اشتراک «ثبت‌نشده» می‌ماند.</p>}
              {notEnough && (
                <Alert tone="red" className="mt-2">
                  <AlertTriangle className="me-1.5 inline size-4" />
                  موجودی کیف پول برای این هزینه کافی نیست.
                </Alert>
              )}
            </Card>

            <Card className="space-y-2.5 p-3">
              <Field label="نام مشتری (اختیاری)">
                <Input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="مثلاً: علی رضایی" />
              </Field>
              <Field label="توضیحات (اختیاری)">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="یادداشت دلخواه" />
              </Field>
              <p className="text-[10px] text-slate-400">نام مشتری، توضیحات و پلن فقط در همین نرم‌افزار ذخیره می‌شوند و به API ارسال نمی‌شوند.</p>
            </Card>
          </>
        )}
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur">
        <div className="flex gap-2">
          <Button onClick={onClose} disabled={busy} className="flex-1">
            انصراف
          </Button>
          <Button variant="primary" loading={busy} disabled={!!err || cost == null || !!testBlocked} onClick={submit} className="flex-[1.4]">
            {mode === 'test' ? 'ساخت اشتراک تست' : 'تأیید و ساخت'}
          </Button>
        </div>
      </div>
    </div>
  );
}

