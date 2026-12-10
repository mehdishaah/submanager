import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowUpFromLine, CalendarPlus, Copy, History, Link2, Power, RefreshCw, RotateCcw, Save, Trash2, ShieldAlert } from 'lucide-react';
import { Alert, Badge, Button, Field, Input, Modal, NumberInput, Progress, Select, Spinner, Textarea } from './ui';
import { QrPanel, StatusBadge } from './common';
import { useApp } from '../store/AppContext';
import { getService, listLedger, listPlans, patchService, type Svc } from '../lib/db';
import { refreshOne } from '../lib/sync';
import { ApiError } from '../lib/api';
import { autoCostOf, costFor } from '../lib/pricing';
import { changeSubLink, deleteService, renewService, setServiceStatus, upgradeSize, upgradeTime, verifyService, type Outcome } from '../lib/ops';
import { copyText } from '../lib/platform';
import { daysLeftText, fmtDate, fmtDateTime, gbText, num, toman } from '../lib/format';
import { effStatus, profitOf, totalDays, costEff } from '../lib/stats';
import { GB } from '../lib/format';

type ActionKey = 'size' | 'time' | 'renew' | 'delete' | 'link' | 'status';

export default function ServiceDetail({ username, onClose }: { username: string; onClose: () => void }) {
  const { version, toast } = useApp();
  const s = useMemo(() => getService(username), [username, version]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [action, setAction] = useState<ActionKey | null>(null);

  const load = async () => {
    // اشتراک حذف‌شده دیگر روی سرور نیست؛ درخواستی برایش ارسال نمی‌شود
    if (getService(username)?.deleted) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadErr(null);
    try {
      const r = await refreshOne(username);
      if (r === 'missing') setLoadErr('این اشتراک دیگر روی سرور وجود ندارد و به «حذف‌شده‌ها» منتقل شد؛ هزینه و فروش آن در حسابداری مانده است.');
    } catch (e) {
      setLoadErr(`${e instanceof ApiError ? e.message : 'دریافت اطلاعات تازه ممکن نشد.'} اطلاعات ذخیره‌شده نمایش داده می‌شود.`);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  if (!s) return null;
  const links: string[] = s.links ? JSON.parse(s.links) : [];
  const e = effStatus(s);
  const pct = s.unlimited || !s.data_limit ? 0 : (s.used_traffic / s.data_limit) * 100;
  const dead = !!s.deleted;

  return (
    <>
      <Modal
        open
        onClose={onClose}
        size="xl"
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="ltr font-mono text-lg">{s.username}</span>
            <StatusBadge s={s} />
            {s.is_test ? <Badge tone="violet">تست</Badge> : <Badge tone="blue">پولی</Badge>}
            {s.unlimited ? <Badge tone="blue">نامحدود</Badge> : null}
            {dead && <Badge tone="red">حذف‌شده</Badge>}
          </span>
        }
        subtitle={
          loading ? (
            <span className="inline-flex items-center gap-1.5"><Spinner className="size-3.5" /> در حال دریافت اطلاعات زنده…</span>
          ) : dead ? (
            `حذف‌شده${s.deleted_at ? ` در ${fmtDateTime(s.deleted_at)}` : ''} · مبلغ برگشتی به کیف پول: ${s.refund != null ? toman(s.refund) : 'نامشخص'}`
          ) : s.fresh_at ? (
            `آخرین به‌روزرسانی زنده: ${fmtDateTime(s.fresh_at)}`
          ) : (
            'اطلاعات زنده دریافت نشده'
          )
        }
        footer={
          <>
            <Button size="sm" variant="ghost" icon={<RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />} onClick={load} disabled={loading}>تازه‌سازی</Button>
            <span className="flex-1" />
            <Button onClick={onClose}>بستن</Button>
          </>
        }
      >
        <div className="space-y-6">
          {loadErr && <Alert tone="amber">{loadErr}</Alert>}
          {s.remote_missing && !dead ? <Alert tone="red">این اشتراک در API پیدا نشد؛ ممکن است خارج از نرم‌افزار حذف شده باشد.</Alert> : null}

          <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
            {/* QR و لینک */}
            <div className="space-y-4">
              {s.sub_link ? (
                <>
                  <QrPanel link={s.sub_link} username={s.username} />
                  <div>
                    <div className="mb-1 text-xs font-medium text-slate-500">ساب‌لینک</div>
                    <input readOnly dir="ltr" value={s.sub_link} onFocus={(ev) => ev.target.select()} className="selectable h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-600" />
                  </div>
                  {links.length > 0 && (
                    <Button size="sm" className="w-full" variant="secondary" icon={<Copy className="size-4" />} onClick={async () => toast((await copyText(links.join('\n'))) ? 'success' : 'error', 'کانفیگ‌های تکی کپی شد.')}>
                      کپی کانفیگ‌های تکی ({num(links.length)})
                    </Button>
                  )}
                </>
              ) : (
                <Alert tone="amber">ساب‌لینک هنوز دریافت نشده است. «تازه‌سازی» را بزنید.</Alert>
              )}
            </div>

            {/* مشخصات */}
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-xs text-slate-500">حجم مصرف‌شده</div>
                    <div className="text-2xl font-extrabold tabular-nums text-slate-900">{gbText(s.used_traffic)}</div>
                  </div>
                  <div className="text-end text-xs text-slate-500">
                    <div>حجم کل: <b className="text-slate-800">{s.unlimited ? 'نامحدود' : gbText(s.data_limit)}</b></div>
                    <div>باقی‌مانده: <b className="text-slate-800">{s.unlimited ? '—' : gbText(s.remaining ?? Math.max(0, s.data_limit - s.used_traffic))}</b></div>
                  </div>
                </div>
                <Progress className="mt-3 !h-2.5" value={pct} tone={pct > 90 ? 'rose' : pct > 70 ? 'amber' : 'indigo'} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
                <Info label="تاریخ شروع (ساخت)" value={fmtDateTime(s.created_at)} />
                <Info label="تاریخ پایان" value={s.expire ? fmtDateTime(s.expire) : 'بدون تاریخ'} sub={e === 'expired' ? 'منقضی شده' : daysLeftText(s.expire)} />
                <Info label="مدت اشتراک" value={totalDays(s) ? `${num(totalDays(s))} روز` : '—'} />
                <Info label="پلن" value={s.plan_name || 'بدون پلن'} />
                <Info label="آخرین اتصال" value={s.online_at ? fmtDateTime(s.online_at) : 'ثبت نشده'} />
                <Info label="آخرین برنامه" value={s.last_client || '—'} ltr />
              </div>
            </div>
          </div>

          <EditForm key={s.username} s={s} />

          {/* عملیات */}
          {!dead && (
            <div>
              <h3 className="mb-3 text-sm font-bold text-slate-800">عملیات روی این اشتراک</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="soft" icon={<ArrowUpFromLine className="size-4" />} onClick={() => setAction('size')} disabled={!!s.unlimited}>افزایش حجم</Button>
                <Button variant="soft" icon={<CalendarPlus className="size-4" />} onClick={() => setAction('time')}>افزایش مدت</Button>
                <Button variant="soft" icon={<RotateCcw className="size-4" />} onClick={() => setAction('renew')}>تمدید</Button>
                <Button variant="secondary" icon={<Power className="size-4" />} onClick={() => setAction('status')}>{e === 'disabled' ? 'فعال‌سازی' : 'غیرفعال‌سازی'}</Button>
                <Button variant="secondary" icon={<Link2 className="size-4" />} onClick={() => setAction('link')}>تغییر لینک</Button>
                <Button variant="danger" className="ms-auto" icon={<Trash2 className="size-4" />} onClick={() => setAction('delete')}>حذف اشتراک</Button>
              </div>
              {s.unlimited ? <p className="mt-2 text-xs text-slate-500">به اشتراک نامحدود حجم اضافه نمی‌شود (محدودیت API).</p> : null}
            </div>
          )}

          <Ledger username={s.username} />
        </div>
      </Modal>
      {action && <ActionModal s={s} action={action} onClose={() => setAction(null)} onDeleted={onClose} />}
    </>
  );
}

function Info({ label, value, sub, ltr }: { label: string; value: ReactNode; sub?: string; ltr?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`mt-0.5 truncate text-[13px] font-semibold text-slate-800 ${ltr ? 'ltr text-end' : ''}`} title={typeof value === 'string' ? value : undefined}>{value}</div>
      {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}

// ───────── ویرایش اطلاعات محلی ─────────
function EditForm({ s }: { s: Svc }) {
  const { toast, confirm, pricing } = useApp();
  const plans = useMemo(() => listPlans(), []);
  const initialPlan = s.plan_id != null ? String(s.plan_id) : s.plan_name === 'سفارشی' ? 'custom' : s.plan_name ? 'legacy' : '';
  const [customer, setCustomer] = useState(s.customer);
  const [note, setNote] = useState(s.note);
  const [planId, setPlanId] = useState<string>(initialPlan);
  const [sale, setSale] = useState<number | null>(s.sale_price);
  const [cost, setCost] = useState<number | null>(s.cost);
  // مقدار حجم/مدت برای پلن «سفارشی»؛ پیش‌فرض: حجم و مدت فعلی همین اشتراک
  const [cGig, setCGig] = useState<number | null>(s.unlimited ? 0 : Math.round(((s.data_limit || 0) / GB) * 100) / 100 || null);
  const [cDay, setCDay] = useState<number | null>(totalDays(s) || null);

  const planName = () => (planId === 'legacy' ? s.plan_name : planId === 'custom' ? 'سفارشی' : plans.find((p) => String(p.id) === planId)?.name ?? null);
  const dirty = customer !== s.customer || note !== s.note || planName() !== s.plan_name || sale !== s.sale_price || cost !== s.cost;
  /** هزینه‌ی ثبت‌شده‌ی واقعی (از API/دستی) با عوض‌کردن پلن بازنویسی نمی‌شود؛ هزینه ثبت‌نشده یا خودکار/تخمینی بازنویسی می‌شود */
  const costReplaceable = s.cost == null || s.cost_src == null || s.cost_src === 'auto' || s.cost_src === 'estimated';

  /** هزینه خودکار طبق قیمت‌های ذخیره‌شده؛ برای تست ۱۵۰ ثابت */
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
      customer: customer.trim(), note: note.trim(),
      plan_id: p ? p.id : planId === 'legacy' ? s.plan_id : null,
      plan_name: planName(),
      sale_price: sale, cost, cost_src: cost !== s.cost ? (cost == null ? null : autoSame ? 'auto' : 'manual') : s.cost_src,
    });
    toast('success', 'اطلاعات ذخیره شد.');
  };

  const profit = sale != null && cost != null ? sale - cost : s.is_test && cost != null ? -cost : null;
  const srcLabel = s.cost_src === 'api' ? 'ثبت‌شده از پاسخ API' : s.cost_src === 'estimated' ? 'محاسبه با قیمت‌های ذخیره‌شده' : s.cost_src === 'auto' ? 'محاسبه خودکار با قیمت‌های تنظیمات' : s.cost_src === 'balance' ? 'از تفاوت موجودی' : s.cost_src === 'manual' ? 'ورود دستی' : null;

  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800">مشتری و اطلاعات مالی <span className="ms-2 text-xs font-normal text-slate-400">(فقط محلی؛ به API ارسال نمی‌شود)</span></h3>
        {dirty && <Button size="sm" variant="primary" icon={<Save className="size-4" />} onClick={save}>ذخیره تغییرات</Button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="نام مشتری"><Input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="مثلاً: علی رضایی" /></Field>
        <Field label="نوع پلن" hint={s.is_test ? 'اشتراک تست: هزینه همیشه ثابت است' : 'با انتخاب پلن یا «سفارشی»، هزینه خودکار محاسبه می‌شود (قابل ویرایش)'}>
          <Select value={planId} onChange={(e) => onPlan(e.target.value)}>
            <option value="">بدون پلن</option>
            {s.plan_name && s.plan_id == null && s.plan_name !== 'سفارشی' && <option value="legacy">{s.plan_name} (ثبت‌شده)</option>}
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="custom">سفارشی (حجم و روز دلخواه)</option>
          </Select>
        </Field>
        {planId === 'custom' && !s.is_test && (
          <>
            <Field label="حجم (گیگ)" hint="۰ = نامحدود"><NumberInput value={cGig} onChange={(v) => onCustom(v, cDay)} suffix="گیگ" /></Field>
            <Field label="مدت (روز)"><NumberInput value={cDay} onChange={(v) => onCustom(cGig, v)} suffix="روز" /></Field>
          </>
        )}
        <Field label="توضیحات" className="md:col-span-2"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="یادداشت دلخواه…" rows={2} /></Field>
        <Field label="قیمت فروش" hint={s.sale_price == null ? 'ثبت‌نشده' : undefined}><NumberInput money suffix="تومان" value={sale} onChange={setSale} placeholder="ثبت‌نشده" /></Field>
        <Field label="هزینه ساخت" hint={s.cost == null && cost == null ? 'ثبت‌نشده' : srcLabel ? `منبع: ${srcLabel}` : undefined}>
          <NumberInput money suffix="تومان" value={cost} onChange={setCost} placeholder="ثبت‌نشده" />
          <button type="button" onClick={recompute} className="mt-1.5 text-xs text-indigo-600 hover:underline">محاسبه خودکار هزینه با قیمت‌های تنظیمات</button>
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 rounded-xl bg-slate-50 px-4 py-3 text-sm">
        <span className="text-slate-500">سود خالص: {profit != null ? <b className={profit < 0 ? 'text-rose-600' : 'text-emerald-600'}>{toman(profit)}</b> : <b className="text-slate-400">ثبت‌نشده</b>}</span>
        {s.fin_at && <span className="text-slate-500">حجم/مدت هنگام ساخت: <b className="text-slate-800">{s.fin_gig === 0 ? 'نامحدود' : gbText(s.fin_gig! * GB, 2)} / {num(s.fin_day)} روز</b></span>}
        {s.deleted ? <span className="text-slate-500">برگشتی حذف به کیف پول: <b className="text-slate-800">{s.refund != null ? toman(s.refund) : 'نامشخص'}</b></span> : null}
      </div>
    </div>
  );
}

// ───────── سوابق ─────────
function Ledger({ username }: { username: string }) {
  const { version } = useApp();
  const rows = useMemo(() => listLedger(username, 50), [username, version]);
  const [open, setOpen] = useState(false);
  if (!rows.length) return null;
  const TYPE: Record<string, string> = { create: 'ساخت', upg_size: 'افزایش حجم', upg_time: 'افزایش مدت', renew: 'تمدید', delete: 'حذف', status: 'تغییر وضعیت', change_link: 'تغییر لینک' };
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 text-sm font-bold text-slate-800"><History className="size-4" /> سوابق عملیات ({num(rows.length)})</button>
      {open && (
        <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 text-[13px]">
          {rows.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="w-28 text-xs text-slate-400">{fmtDateTime(r.created_at)}</span>
              <Badge tone={r.status === 'success' ? 'green' : r.status === 'failed' ? 'red' : 'amber'}>{r.status === 'success' ? 'موفق' : r.status === 'failed' ? 'ناموفق' : 'نامشخص'}</Badge>
              <b>{TYPE[r.type] ?? r.type}</b>
              <span className="flex-1 text-slate-600">{r.detail}</span>
              {r.cost ? <span className="text-rose-600">هزینه {toman(r.cost)}</span> : null}
              {r.sale ? <span className="text-emerald-600">فروش {toman(r.sale)}</span> : null}
              {r.refund ? <span className="text-sky-600">برگشت {toman(r.refund)}</span> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ───────── پنجره عملیات ─────────
function ActionModal({ s, action, onClose, onDeleted }: { s: Svc; action: ActionKey; onClose: () => void; onDeleted: () => void }) {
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

  const titles: Record<ActionKey, string> = { size: 'افزایش حجم', time: 'افزایش مدت', renew: 'تمدید اشتراک', delete: 'حذف اشتراک', link: 'تغییر لینک اشتراک', status: s.status === 'disabled' ? 'فعال‌سازی اشتراک' : 'غیرفعال‌سازی اشتراک' };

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

  return (
    <Modal
      open
      onClose={close}
      locked={busy}
      size="sm"
      title={titles[action]}
      subtitle={<span className="ltr font-mono">{s.username}</span>}
      footer={
        out ? (
          <>
            {out.status === 'unknown' && <Button loading={busy} variant="primary" onClick={verify}>بررسی وضعیت</Button>}
            <Button onClick={close}>بستن</Button>
          </>
        ) : (
          <>
            <Button onClick={close} disabled={busy}>انصراف</Button>
            <Button variant={action === 'delete' ? 'danger' : 'primary'} loading={busy} disabled={!!validation} onClick={run}>
              {action === 'delete' ? 'حذف قطعی' : 'تأیید و ارسال'}
            </Button>
          </>
        )
      }
    >
      {out ? (
        <div className="space-y-3">
          <Alert tone={out.status === 'success' ? 'green' : out.status === 'failed' ? 'red' : 'amber'}>
            <b>{out.status === 'success' ? 'موفق: ' : out.status === 'failed' ? 'ناموفق: ' : 'نامشخص: '}</b>
            {out.message}
          </Alert>
          {out.extra?.map((x) => <Alert key={x} tone="blue">{x}</Alert>)}
          {out.status === 'success' && out.data && <ResultDetails action={action} data={out.data} />}
          {verified && <Alert tone="blue">{verified}</Alert>}
        </div>
      ) : (
        <div className="space-y-4">
          {action === 'size' && (
            <>
              <Field label="حجم اضافه (گیگ)" hint={me ? `حداقل ${num(me.limits.min_add_gig)} گیگ` : undefined}><NumberInput autoFocus value={gig} onChange={setGig} suffix="گیگ" /></Field>
              <SaleField sale={sale} setSale={setSale} />
            </>
          )}
          {action === 'time' && (
            <>
              <Field label="روز اضافه" hint={me ? `حداقل ${num(me.limits.min_add_day)} روز` : undefined}><NumberInput autoFocus value={day} onChange={setDay} suffix="روز" /></Field>
              <p className="text-xs leading-6 text-slate-500">طبق API، وضعیت اشتراک پس از افزایش مدت «فعال» می‌شود (حتی اگر دستی غیرفعال کرده باشید).</p>
              <SaleField sale={sale} setSale={setSale} />
            </>
          )}
          {action === 'renew' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="حجم جدید (گیگ)" hint={me?.limits.unlimited_enabled ? '۰ = نامحدود' : undefined}><NumberInput autoFocus value={rGig} onChange={setRGig} suffix="گیگ" /></Field>
                <Field label="روز"><NumberInput value={rDay} onChange={setRDay} suffix="روز" /></Field>
              </div>
              <Alert tone="amber">مصرف فعلی صفر می‌شود. برای اشتراک حجمی، حجم باقی‌مانده قبلی به حجم جدید اضافه می‌شود؛ برای اشتراک تست، یا تبدیل حجمی به نامحدود، باقی‌مانده دوره قبل منتقل نمی‌شود.</Alert>
              <SaleField sale={sale} setSale={setSale} />
            </>
          )}
          {action === 'status' && <p className="text-sm leading-7 text-slate-700">{s.status === 'disabled' ? 'اشتراک دوباره فعال می‌شود.' : 'اشتراک غیرفعال می‌شود و مشتری نمی‌تواند وصل شود؛ زمان و حجم سر جای خود می‌ماند.'}</p>}
          {action === 'link' && <Alert tone="amber">لینک اشتراک و کانفیگ‌های قبلی باطل می‌شوند و مشتری باید لینک جدید را وارد کند. این عملیات هزینه ندارد.</Alert>}
          {action === 'delete' && (
            <>
              <Alert tone="red"><ShieldAlert className="me-1.5 inline size-4" />اشتراک برای همیشه از سرور حذف می‌شود و قابل بازگشت نیست.</Alert>
              <p className="text-sm leading-7 text-slate-600">ارزش حجم و زمان استفاده‌نشده طبق قوانین API به کیف پول برمی‌گردد (اشتراک تست و مبالغ ۵۰۰ تومان یا کمتر برگشت ندارد). <b>مبلغ دقیق فقط پس از حذف از پاسخ API نمایش و ثبت می‌شود.</b></p>
              <p className="text-xs leading-6 text-slate-500">این اشتراک در بخش «حذف‌شده‌ها» می‌ماند و هزینه ساخت، قیمت فروش و سودش در حسابداری حفظ می‌شود؛ مبلغ برگشتی هم کنارش ثبت می‌شود.</p>
              {(s.sale_price ?? 0) > 0 && (
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="mt-1.5 size-4 accent-indigo-600" checked={removeSale} onChange={(e) => setRemoveSale(e.target.checked)} />
                  <span>فقط اگر وجه فروش را به مشتری پس داده‌اید: فروش این اشتراک ({toman(s.sale_price)}) از آمار صفر شود.</span>
                </label>
              )}
            </>
          )}
          {est != null && (
            <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3 text-sm">
              <span className="text-indigo-900">هزینه طبق قیمت فعلی API</span>
              <b className="text-indigo-700">{toman(est)}</b>
            </div>
          )}
          {est != null && me && est > me.balance && <Alert tone="red">موجودی کیف پول ({toman(me.balance)}) کمتر از هزینه است.</Alert>}
          {validation && <p className="text-xs text-rose-600">{validation}</p>}
        </div>
      )}
    </Modal>
  );
}

function SaleField({ sale, setSale }: { sale: number | null; setSale: (v: number | null) => void }) {
  return <Field label="قیمت فروش این عملیات به مشتری (اختیاری)" hint="به قیمت فروش ثبت‌شده اشتراک اضافه می‌شود"><NumberInput money suffix="تومان" value={sale} onChange={setSale} placeholder="۰" /></Field>;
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
    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3 px-3.5 py-2"><span className="text-slate-500">{k}</span><b className={`selectable truncate ${k === 'لینک جدید' ? 'ltr text-[11px]' : ''}`}>{v}</b></div>
      ))}
    </div>
  );
}

export { profitOf, costEff };
