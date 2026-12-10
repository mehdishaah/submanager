import { api, ApiError, getMe, type MeResult } from './api';
import {
  addLedger, addPending, allServices, deletePending, getService, patchService, resolveUnknownLedger, upsertRemote,
  type PendingCreate, type Svc,
} from './db';
import { logError, logInfo } from './logger';
import { nowSec, num, toman } from './format';
import { refreshOne, syncList } from './sync';
import { adjustCachedBalance, autoRecordCosts, costFor, loadMeCache, pricingMe } from './pricing';

const loadBalance = () => loadMeCache()?.me.balance ?? null;

export interface Outcome<T = Record<string, unknown>> {
  status: 'success' | 'failed' | 'unknown';
  message: string;
  data?: T;
  extra?: string[];
}

const num_ = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const busy = new Set<string>();
export const isBusy = (u: string) => busy.has(u);

type R = Record<string, unknown>;

function failFrom(e: unknown, label: string, username: string | null, type: string): Outcome {
  const err = e instanceof ApiError ? e : new ApiError({ message: 'خطای داخلی نرم‌افزار', http: 0, raw: String(e), uncertain: false, kind: 'config' });
  if (err.uncertain) {
    addLedger({ username, type, status: 'unknown', cost: null, sale: null, refund: null, detail: `${label}: نتیجه نامشخص` });
    return {
      status: 'unknown',
      message: `نتیجه عملیات «${label}» نامشخص است: ${err.message} درخواست دوباره ارسال نشد؛ ابتدا وضعیت اشتراک را بررسی کنید (دکمه «بررسی وضعیت»).`,
    };
  }
  addLedger({ username, type, status: 'failed', cost: null, sale: null, refund: null, detail: `${label}: ${err.message}` });
  return { status: 'failed', message: err.message };
}

async function guarded<T>(username: string, fn: () => Promise<Outcome<T>>): Promise<Outcome<T>> {
  if (busy.has(username)) return { status: 'failed', message: 'یک عملیات دیگر روی این اشتراک در حال انجام است.' };
  busy.add(username);
  try {
    return await fn();
  } finally {
    busy.delete(username);
  }
}

function addFinancial(username: string, cost: number | null, sale: number | null): string[] {
  const notes: string[] = [];
  const s = getService(username);
  if (!s) return notes;
  const patch: Parameters<typeof patchService>[1] = {};
  if (cost && cost > 0) {
    if (s.cost != null) patch.cost = s.cost + cost;
    else notes.push('هزینه ساخت این اشتراک ثبت نشده بود؛ هزینه این عملیات فقط در سوابق ذخیره شد.');
  }
  if (sale && sale > 0) {
    if (s.sale_price != null) patch.sale_price = s.sale_price + sale;
    else notes.push('قیمت فروش این اشتراک ثبت نشده بود؛ مبلغ فروش این عملیات فقط در سوابق ذخیره شد.');
  }
  patchService(username, patch);
  return notes;
}

function applyService(res: R | undefined, extra: R = {}) {
  const svc = res && typeof res.service === 'object' && res.service ? (res.service as R) : null;
  if (svc) upsertRemote([{ ...extra, ...svc }], { fresh: true, now: nowSec() });
}

// ───────────────────────── افزایش حجم / مدت، تمدید ─────────────────────────
export function upgradeSize(username: string, gig: number, sale: number | null): Promise<Outcome> {
  return guarded(username, async () => {
    try {
      const r = await api<R>('upg_size', { username, gig });
      const price = num_(r.result.price) ?? 0;
      adjustCachedBalance(-price);
      applyService(r.result);
      const notes = addFinancial(username, price, sale);
      addLedger({ username, type: 'upg_size', status: 'success', cost: price, sale, refund: null, detail: `افزایش ${num(gig, 2)} گیگ` });
      return { status: 'success', message: `حجم افزایش یافت. مبلغ کسرشده: ${toman(price)}.`, data: r.result, extra: notes };
    } catch (e) {
      return failFrom(e, 'افزایش حجم', username, 'upg_size');
    }
  });
}

export function upgradeTime(username: string, day: number, sale: number | null): Promise<Outcome> {
  return guarded(username, async () => {
    try {
      const r = await api<R>('upg_time', { username, day });
      const price = num_(r.result.price) ?? 0;
      adjustCachedBalance(-price);
      applyService(r.result);
      const notes = addFinancial(username, price, sale);
      addLedger({ username, type: 'upg_time', status: 'success', cost: price, sale, refund: null, detail: `افزایش ${num(day)} روز` });
      return { status: 'success', message: `مدت افزایش یافت. مبلغ کسرشده: ${toman(price)}.`, data: r.result, extra: notes };
    } catch (e) {
      return failFrom(e, 'افزایش مدت', username, 'upg_time');
    }
  });
}

export function renewService(username: string, gig: number, day: number, sale: number | null): Promise<Outcome> {
  return guarded(username, async () => {
    try {
      const r = await api<R>('renew', { username, gig, day });
      const price = num_(r.result.price) ?? 0;
      adjustCachedBalance(-price);
      applyService(r.result);
      const notes = addFinancial(username, price, sale);
      addLedger({ username, type: 'renew', status: 'success', cost: price, sale, refund: null, detail: `تمدید ${gig === 0 ? 'نامحدود' : num(gig, 2) + ' گیگ'} / ${num(day)} روز` });
      return { status: 'success', message: `اشتراک تمدید شد. مبلغ کسرشده: ${toman(price)}.`, data: r.result, extra: notes };
    } catch (e) {
      return failFrom(e, 'تمدید', username, 'renew');
    }
  });
}

// ───────────────────────── وضعیت، لینک، حذف ─────────────────────────
export function setServiceStatus(username: string, status: 'active' | 'disabled'): Promise<Outcome> {
  return guarded(username, async () => {
    try {
      const r = await api<R>('reverse_mode', { username, status });
      applyService(r.result);
      addLedger({ username, type: 'status', status: 'success', cost: null, sale: null, refund: null, detail: status === 'active' ? 'فعال‌سازی' : 'غیرفعال‌سازی' });
      return { status: 'success', message: status === 'active' ? 'اشتراک فعال شد.' : 'اشتراک غیرفعال شد.', data: r.result };
    } catch (e) {
      return failFrom(e, 'تغییر وضعیت', username, 'status');
    }
  });
}

export function changeSubLink(username: string): Promise<Outcome> {
  return guarded(username, async () => {
    try {
      const r = await api<R>('change_link', { username });
      const link = typeof r.result.new_sub_link === 'string' ? r.result.new_sub_link : null;
      if (r.result.service) applyService(r.result, link ? { sub_link: link } : {});
      else await refreshOne(username).catch(() => undefined);
      addLedger({ username, type: 'change_link', status: 'success', cost: null, sale: null, refund: null, detail: 'تغییر لینک اشتراک' });
      return { status: 'success', message: 'لینک اشتراک تغییر کرد. لینک قبلی باطل شد؛ لینک جدید را به مشتری بدهید.', data: r.result };
    } catch (e) {
      return failFrom(e, 'تغییر لینک', username, 'change_link');
    }
  });
}

export function deleteService(username: string, removeSale: boolean): Promise<Outcome> {
  return guarded(username, async () => {
    try {
      autoRecordCosts(); // هزینه/فروش ثبت‌نشده پیش از حذف محاسبه شود تا در حسابداری بماند
      const r = await api<R>('delsv', { username });
      const hasRefund = typeof r.return_price === 'number';
      const refund = hasRefund ? (r.return_price as number) : 0;
      const s = getService(username);
      const patch: Parameters<typeof patchService>[1] = { deleted: 1, deleted_at: nowSec(), refund };
      if (removeSale && s?.sale_price != null) patch.sale_price = 0;
      patchService(username, patch);
      if (refund > 0) adjustCachedBalance(refund);
      addLedger({
        username, type: 'delete', status: 'success', cost: null, sale: null, refund,
        detail: hasRefund ? `حذف اشتراک؛ برگشت ${toman(refund)} (روز مانده ${num_(r.left_time_day) ?? '—'}، حجم مانده ${num_(r.left_data_gig) ?? '—'} گیگ)` : 'حذف اشتراک؛ مبلغی در پاسخ API اعلام نشد',
      });
      return {
        status: 'success',
        message: hasRefund ? `اشتراک حذف شد. مبلغ برگشتی طبق پاسخ API: ${toman(refund)}.` : 'اشتراک حذف شد (پاسخ API مبلغ برگشتی نداشت؛ ممکن است قبلاً حذف شده یا مشمول برگشت نباشد).',
        data: r as R,
      };
    } catch (e) {
      return failFrom(e, 'حذف اشتراک', username, 'delete');
    }
  });
}

/** بررسی وضعیت پس از نتیجه نامشخص: اطلاعات زنده را می‌خواند */
export async function verifyService(username: string): Promise<Svc | null> {
  const r = await refreshOne(username);
  return r === 'ok' ? getService(username) : null;
}

// ───────────────────────── ساخت اشتراک ─────────────────────────
export interface CreateInput {
  test: boolean;
  gig: number;
  day: number;
  customer: string;
  note: string;
  plan: { id: number | null; name: string } | null;
  sale: number | null;
}
export interface CreateOutcome extends Outcome {
  username?: string;
  pendingId?: number;
  cost?: number | null;
}

let creating = false;
export const isCreating = () => creating;

export async function createSubscription(inp: CreateInput): Promise<CreateOutcome> {
  if (creating) return { status: 'failed', message: 'ساخت اشتراک قبلی هنوز در حال انجام است.' };
  creating = true;
  const started = nowSec();
  // قیمت‌ها ثابت‌اند و از «me» ذخیره‌شده خوانده می‌شوند؛ هیچ درخواست شبکه‌ای پیش از ساخت ارسال نمی‌شود
  const me: MeResult = pricingMe();
  const estCost = costFor(me, inp.gig, inp.day, inp.test);
  const pendingId = addPending({
    started_at: started, is_test: inp.test ? 1 : 0, gig: inp.test ? me.limits.test_gig : inp.gig, day: inp.test ? me.limits.test_day : inp.day,
    known: JSON.stringify(allServices(true).map((s) => s.username)), balance_before: loadBalance(),
    customer: inp.customer, note: inp.note, plan_id: inp.plan?.id ?? null, plan_name: inp.plan?.name ?? null,
    sale_price: inp.sale, est_cost: estCost, status: 'unknown',
  });
  try {
    const r = await api<R>('create', inp.test ? { test: 1 } : { test: 0, gig: inp.gig, day: inp.day }, { timeout: 90000 });
    const s = r.result;
    const service = (s.service && typeof s.service === 'object' ? s.service : {}) as R;
    upsertRemote(
      [{ username: s.username, sub_link: s.sub_link, tak_links: s.tak_links, expiryTime: s.expiryTime, created_at: s.created_at, test: s.test === 1, unlimited: s.unlimited, data_limit: s.gig_byte, ...service }],
      { fresh: true, now: nowSec() },
    );
    const username = String(s.username);
    const charged = num_(s.charged) ?? (inp.test ? null : num_(s.price));
    const cost = charged ?? estCost;
    patchService(username, {
      customer: inp.customer, note: inp.note, plan_id: inp.plan?.id ?? null, plan_name: inp.plan?.name ?? null,
      sale_price: inp.sale ?? (inp.test ? 0 : null), cost, cost_src: num_(s.charged) != null ? 'api' : 'estimated',
      fin_gig: num_(s.gig), fin_day: num_(s.day), fin_at: nowSec(),
    });
    deletePending(pendingId);
    adjustCachedBalance(-(cost ?? 0), inp.test);
    addLedger({
      username, type: 'create', status: 'success', cost, sale: inp.sale ?? (inp.test ? 0 : null), refund: null, created_at: started,
      detail: inp.test ? 'ساخت اشتراک تست' : `ساخت ${s.gig === 0 ? 'نامحدود' : `${num(num_(s.gig), 2)} گیگ`} / ${num(num_(s.day))} روز`,
    });
    logInfo(`اشتراک ساخته شد: ${username}`);
    return { status: 'success', message: 'اشتراک با موفقیت ساخته شد.', username, cost, data: r.result };
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError({ message: 'خطای داخلی نرم‌افزار', http: 0, raw: String(e), uncertain: false, kind: 'config' });
    if (err.uncertain) {
      logError('ساخت اشتراک: نتیجه نامشخص');
      addLedger({ username: null, type: 'create', status: 'unknown', cost: null, sale: null, refund: null, created_at: started, detail: 'ساخت اشتراک: نتیجه نامشخص (قطع ارتباط)' });
      return {
        status: 'unknown', pendingId,
        message: `نتیجه ساخت نامشخص است: ${err.message} برای جلوگیری از اشتراک تکراری، درخواست دوباره ارسال نشد. ابتدا «بررسی وضعیت» را بزنید.`,
      };
    }
    deletePending(pendingId);
    addLedger({ username: null, type: 'create', status: 'failed', cost: null, sale: null, refund: null, created_at: started, detail: err.message });
    return { status: 'failed', message: err.message };
  } finally {
    creating = false;
  }
}

// ───────────────────────── رفع ابهام ساخت نامشخص ─────────────────────────
export interface PendingCheck {
  candidates: Svc[];
  balanceDiff: number | null;
}
export async function checkPending(p: PendingCreate): Promise<PendingCheck> {
  await syncList();
  const known = new Set<string>(JSON.parse(p.known || '[]'));
  const candidates = allServices(true).filter((s) => !known.has(s.username) && (s.created_at == null || s.created_at >= p.started_at - 180));
  let balanceDiff: number | null = null;
  try {
    const me = (await getMe()).result;
    if (p.balance_before != null) balanceDiff = p.balance_before - me.balance;
  } catch {
    /* اختیاری */
  }
  return { candidates, balanceDiff };
}

export function linkPending(p: PendingCreate, username: string, balanceDiff: number | null) {
  const useDiff = balanceDiff != null && balanceDiff > 0;
  const cost = useDiff ? balanceDiff : p.est_cost;
  const s = getService(username);
  patchService(username, {
    customer: p.customer, note: p.note, plan_id: p.plan_id, plan_name: p.plan_name,
    sale_price: p.sale_price ?? (p.is_test ? 0 : null), cost, cost_src: useDiff ? 'balance' : 'estimated',
    fin_gig: s && s.data_limit ? Math.round((s.data_limit / 1073741824) * 100) / 100 : p.gig, fin_day: p.day, fin_at: nowSec(),
  });
  resolveUnknownLedger(p.started_at, 'success', `ساخت تأییدشده پس از بررسی (هزینه ${useDiff ? 'از تفاوت موجودی' : 'تخمینی'})`, username, cost);
  deletePending(p.id);
}
export function dismissPending(p: PendingCreate) {
  resolveUnknownLedger(p.started_at, 'failed', 'کاربر تأیید کرد اشتراکی ساخته نشده است', null, null);
  deletePending(p.id);
}
