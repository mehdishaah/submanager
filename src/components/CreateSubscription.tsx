import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Copy, FlaskConical, Layers, Wallet } from 'lucide-react';
import { Alert, Badge, Button, Card, Field, Input, Modal, NumberInput, Spinner, Textarea } from './ui';
import { QrPanel } from './common';
import { useApp } from '../store/AppContext';
import { getService, listPlans, type Plan, type Svc } from '../lib/db';
import { api, ApiError, formulaPrice } from '../lib/api';
import { createSubscription, type CreateOutcome } from '../lib/ops';
import { copyText } from '../lib/platform';
import { fmtDateTime, gbText, num, toman } from '../lib/format';

type Mode = 'paid' | 'test';

export default function CreateSubscription({ onClose }: { onClose: () => void }) {
  const { me, meError, meLoading, refreshMe, version, go, confirm, toast } = useApp();
  const plans = useMemo(() => listPlans(), [version]);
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
  const [quote, setQuote] = useState<{ price: number; enough: boolean } | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const pickPlan = (p: Plan) => {
    setPlan(p);
    setGig(p.gig);
    setDay(p.day);
    setSale(p.price);
  };

  const L = me?.limits;
  const err = (() => {
    if (!me || !L) return null;
    if (mode === 'test') return L.test_enabled ? null : 'ساخت اشتراک تست در این ربات غیرفعال است.';
    if (!plan) return 'ابتدا یکی از پلن‌ها را انتخاب کنید.';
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
  const testLeft = L ? L.max_tests - L.tests_used : null;
  const testBlocked = mode === 'test' && L && (!L.test_enabled || (testLeft != null && testLeft <= 0));

  // قیمت دقیق از endpoint «price» (بدون خرید)؛ در صورت خطا، فرمول مستندات
  useEffect(() => {
    setQuote(null);
    if (mode !== 'paid' || !me || err || gig == null || day == null) return;
    let alive = true;
    setQuoteBusy(true);
    const t = setTimeout(async () => {
      try {
        const r = await api<{ price: number; enough: boolean }>('price', { gig, day }, { http: 'GET', timeout: 20000 });
        if (alive) setQuote({ price: r.result.price, enough: r.result.enough });
      } catch {
        /* از فرمول استفاده می‌شود */
      } finally {
        if (alive) setQuoteBusy(false);
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [mode, gig, day, me, err]);

  const cost = !me ? null : mode === 'test' ? me.prices.test : quote ? quote.price : gig != null && day != null && !err ? formulaPrice(me, gig, day) : null;
  const effSale = mode === 'test' ? sale ?? 0 : sale;
  const profit = cost != null && effSale != null ? effSale - cost : null;
  const custom = plan && (gig !== plan.gig || day !== plan.day);
  const notEnough = me && cost != null && cost > me.balance;

  const submit = async () => {
    if (!me || cost == null) return;
    const ok = await confirm({
      title: mode === 'test' ? 'ساخت اشتراک تست' : 'تأیید ساخت اشتراک',
      confirmText: 'بله، بساز',
      body: (
        <div className="space-y-1.5">
          <div>{mode === 'test' ? `اشتراک تست (${num(me.limits.test_gig, 2)} گیگ / ${num(me.limits.test_day)} روز)` : `اشتراک ${gig === 0 ? 'نامحدود' : gbText(gig)} / ${num(day)} روز${custom ? ' (سفارشی)' : ''} · پلن ${plan?.name}`}</div>
          <div>مبلغ کسر از کیف پول: <b>{toman(cost)}</b></div>
          <div className="text-xs text-slate-500">این عملیات مالی است و پس از تأیید از موجودی شما کسر می‌شود.</div>
        </div>
      ),
    });
    if (!ok) return;
    setBusy(true);
    const r = await createSubscription({
      test: mode === 'test', gig: gig ?? 0, day: day ?? 0, customer: customer.trim(), note: note.trim(),
      plan: mode === 'paid' && plan ? { id: plan.id, name: plan.name } : null, sale: effSale,
    });
    setBusy(false);
    setOut(r);
    void refreshMe();
    if (r.status === 'success' && r.username) setCreated(getService(r.username));
  };

  // ───── نمای نتیجه ─────
  if (out) {
    const s = created;
    return (
      <Modal
        open onClose={onClose} size={out.status === 'success' ? 'lg' : 'md'}
        title={out.status === 'success' ? 'اشتراک ساخته شد' : out.status === 'unknown' ? 'نتیجه ساخت نامشخص است' : 'ساخت انجام نشد'}
        footer={
          out.status === 'unknown' ? (<><Button variant="primary" onClick={() => { onClose(); go('subs'); }}>رفتن به بررسی وضعیت</Button><Button onClick={onClose}>بستن</Button></>)
            : out.status === 'failed' ? (<><Button onClick={() => setOut(null)}>بازگشت و اصلاح</Button><Button onClick={onClose}>بستن</Button></>)
            : (<Button variant="primary" onClick={onClose}>بستن</Button>)
        }
      >
        {out.status === 'success' && s ? (
          <div className="grid gap-6 md:grid-cols-[200px_1fr]">
            {s.sub_link ? <QrPanel link={s.sub_link} username={s.username} /> : <Alert tone="amber">ساب‌لینک در پاسخ نبود.</Alert>}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-emerald-600"><CheckCircle2 className="size-5" /><b>ساخت با موفقیت انجام شد</b></div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <KV k="نام کاربری" v={<span className="ltr font-mono font-bold">{s.username}</span>} />
                <KV k="نوع" v={s.is_test ? 'تست' : 'پولی'} />
                <KV k="حجم" v={s.unlimited ? 'نامحدود' : gbText(s.data_limit)} />
                <KV k="پایان" v={fmtDateTime(s.expire)} />
                <KV k="هزینه ساخت (API)" v={toman(s.cost)} />
                <KV k="قیمت فروش" v={s.sale_price != null ? toman(s.sale_price) : 'ثبت‌نشده'} />
                {s.customer && <KV k="مشتری" v={s.customer} />}
                {profit != null && <KV k="سود خالص" v={<span className={profit < 0 ? 'text-rose-600' : 'text-emerald-600'}>{toman(profit)}</span>} />}
              </div>
              {s.sub_link && (
                <div>
                  <div className="mb-1 text-xs text-slate-500">ساب‌لینک</div>
                  <div className="flex gap-2">
                    <input readOnly dir="ltr" value={s.sub_link} onFocus={(e) => e.target.select()} className="selectable h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px]" />
                    <Button size="sm" icon={<Copy className="size-4" />} onClick={async () => toast((await copyText(s.sub_link!)) ? 'success' : 'error', 'ساب‌لینک کپی شد.')}>کپی</Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <Alert tone={out.status === 'unknown' ? 'amber' : 'red'}>{out.message}</Alert>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      open onClose={onClose} size="lg" locked={busy}
      title="ساخت اشتراک جدید"
      subtitle={me ? <span className="flex items-center gap-1.5"><Wallet className="size-3.5" /> موجودی: {toman(me.balance)}</span> : meLoading ? 'در حال دریافت قیمت‌ها…' : undefined}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>انصراف</Button>
          <Button variant="primary" loading={busy} disabled={!me || !!err || cost == null || !!testBlocked} onClick={submit}>
            {mode === 'test' ? 'ساخت اشتراک تست' : 'تأیید و ساخت'}
          </Button>
        </>
      }
    >
      {!me ? (
        <div className="py-10 text-center">
          {meLoading ? <Spinner className="mx-auto size-7" /> : <Alert tone="red">{meError ?? 'اطلاعات حساب دریافت نشد.'}<div className="mt-3"><Button size="sm" onClick={() => void refreshMe()}>تلاش مجدد</Button></div></Alert>}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {([['paid', 'اشتراک پولی', Layers], ['test', 'اشتراک تست', FlaskConical]] as const).map(([k, label, I]) => (
              <button key={k} onClick={() => setMode(k)} className={clsx('flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-medium transition', mode === k ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500')}>
                <I className="size-4" /> {label}
              </button>
            ))}
          </div>

          {mode === 'paid' ? (
            <>
              <div>
                <div className="mb-2 flex items-center justify-between text-[13px] font-medium text-slate-700">
                  <span>۱. انتخاب پلن <span className="text-rose-500">*</span></span>
                  <button className="text-xs text-indigo-600 hover:underline" onClick={() => { onClose(); go('plans'); }}>مدیریت پلن‌ها</button>
                </div>
                {plans.length === 0 ? (
                  <Alert tone="amber">هنوز پلنی تعریف نکرده‌اید. برای ساخت اشتراک پولی ابتدا از منوی «پلن‌ها» یک پلن بسازید.</Alert>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
                    {plans.map((p) => (
                      <button key={p.id} onClick={() => pickPlan(p)} className={clsx('rounded-xl border p-3 text-start transition', plan?.id === p.id ? 'border-indigo-500 bg-indigo-50 ring-4 ring-indigo-500/10' : 'border-slate-200 hover:border-indigo-300')}>
                        <div className="truncate text-sm font-bold text-slate-900">{p.name}</div>
                        <div className="mt-1 text-xs text-slate-500">{p.gig === 0 ? 'نامحدود' : `${num(p.gig, 2)} گیگ`} · {num(p.day)} روز</div>
                        <div className="mt-1 text-xs font-semibold text-indigo-700">{toman(p.price)}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {plan && (
                <>
                  <div>
                    <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-slate-700">۲. حجم و مدت {custom && <Badge tone="violet">سفارشی</Badge>}</div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="حجم (گیگ)" hint={`${L!.unlimited_enabled ? '۰ = نامحدود · ' : ''}حداقل ${num(L!.min_gig, 2)}، حداکثر ${num(L!.max_gig)}`}><NumberInput value={gig} onChange={setGig} suffix="گیگ" /></Field>
                      <Field label="مدت (روز)" hint={`بین ${num(L!.min_day)} تا ${num(L!.max_day)}`}><NumberInput value={day} onChange={setDay} suffix="روز" /></Field>
                    </div>
                    {plan && custom && <button className="mt-2 text-xs text-indigo-600 hover:underline" onClick={() => pickPlan(plan)}>بازگشت به مقادیر پیش‌فرض پلن</button>}
                  </div>
                  {err && <p className="text-xs text-rose-600">{err}</p>}
                </>
              )}
            </>
          ) : (
            <Card className="space-y-3 bg-violet-50/50 p-4">
              {!L!.test_enabled ? <Alert tone="red">ساخت اشتراک تست در این ربات غیرفعال است.</Alert> : testLeft != null && testLeft <= 0 ? <Alert tone="red">سقف تعداد تست‌ها پر شده است.</Alert> : null}
              <div className="grid grid-cols-3 gap-3 text-center">
                <TestStat k="حجم تست" v={`${num(L!.test_gig, 2)} گیگ`} />
                <TestStat k="مدت تست" v={`${num(L!.test_day)} روز`} />
                <TestStat k="هزینه تست (API)" v={toman(me.prices.test)} />
              </div>
              <p className="text-xs text-slate-500">حجم، مدت و هزینه تست ثابت است و از API خوانده می‌شود · استفاده‌شده: {num(L!.tests_used)} از {num(L!.max_tests)}</p>
            </Card>
          )}

          {(mode === 'test' || plan) && (
            <>
              <div>
                <div className="mb-2 text-[13px] font-medium text-slate-700">{mode === 'paid' ? '۳. ' : '۱. '}مبلغ فروش و سود</div>
                <div className="grid gap-3 md:grid-cols-[1fr_1.4fr]">
                  <Field label={mode === 'test' ? 'قیمت فروش (اختیاری)' : 'قیمت فروش'}><NumberInput money suffix="تومان" value={sale} onChange={setSale} placeholder={mode === 'test' ? '۰' : 'ثبت‌نشده'} /></Field>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div><div className="text-[11px] text-slate-500">هزینه ساخت {mode === 'paid' && quote ? '(API)' : ''}</div><div className="mt-1 text-sm font-bold tabular-nums">{quoteBusy ? <Spinner className="mx-auto size-4" /> : toman(cost)}</div></div>
                    <div><div className="text-[11px] text-slate-500">فروش</div><div className="mt-1 text-sm font-bold tabular-nums">{effSale != null ? toman(effSale) : '—'}</div></div>
                    <div><div className="text-[11px] text-slate-500">سود تخمینی</div><div className={clsx('mt-1 text-sm font-bold tabular-nums', profit != null && (profit < 0 ? 'text-rose-600' : 'text-emerald-600'))}>{profit != null ? toman(profit) : '—'}</div></div>
                  </div>
                </div>
                {mode === 'paid' && sale == null && <p className="mt-1.5 text-xs text-slate-500">اگر قیمت فروش را وارد نکنید، فروش و سود این اشتراک «ثبت‌نشده» می‌ماند.</p>}
                {notEnough && <Alert tone="red" className="mt-3"><AlertTriangle className="me-1.5 inline size-4" />موجودی کیف پول برای این هزینه کافی نیست.</Alert>}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="نام مشتری (اختیاری)"><Input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="مثلاً: علی رضایی" /></Field>
                <Field label="توضیحات (اختیاری)"><Textarea rows={1} className="!min-h-10" value={note} onChange={(e) => setNote(e.target.value)} placeholder="یادداشت دلخواه" /></Field>
              </div>
              <p className="text-xs text-slate-400">نام مشتری، توضیحات و پلن فقط در همین نرم‌افزار ذخیره می‌شوند و به API ارسال نمی‌شوند.</p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

const KV = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="rounded-lg bg-slate-50 px-3 py-2"><div className="text-[11px] text-slate-500">{k}</div><div className="mt-0.5 text-[13px] font-semibold">{v}</div></div>
);
const TestStat = ({ k, v }: { k: string; v: string }) => (
  <div className="rounded-xl bg-white p-3 shadow-sm"><div className="text-[11px] text-slate-500">{k}</div><div className="mt-1 text-sm font-bold">{v}</div></div>
);

export { ApiError };
