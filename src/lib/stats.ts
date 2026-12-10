import { GB, nowSec } from './format';
import type { Svc } from './db';
import { inRange, type Range } from './period';
import { dateToJalali, jalaliToDate, JALALI_MONTHS } from './jalali';

export type EffStatus = 'active' | 'on_hold' | 'disabled' | 'limited' | 'expired' | 'unknown';

/** وضعیت مؤثر: اگر داده کش‌شده قدیمی باشد، از تاریخ و حجم هم کمک می‌گیریم */
export function effStatus(s: Svc, now = nowSec()): EffStatus {
  const st = s.status as EffStatus;
  if (st === 'disabled') return 'disabled';
  if (st === 'expired') return 'expired';
  if (s.expire > 0 && s.expire < now) return 'expired';
  if (st === 'limited') return 'limited';
  if (!s.unlimited && s.data_limit > 0 && s.used_traffic >= s.data_limit) return 'limited';
  if (st === 'active' || st === 'on_hold') return st;
  return 'unknown';
}

export const STATUS_FA: Record<EffStatus, string> = {
  active: 'فعال', on_hold: 'در انتظار اتصال', disabled: 'غیرفعال', limited: 'اتمام حجم', expired: 'منقضی', unknown: 'نامشخص',
};

export const hasFin = (s: Svc) => s.sale_price != null || s.cost != null;
/**
 * هزینه ساخت ثبت‌شده. برای اشتراک‌های حذف‌شده هم همان هزینه اصلی می‌ماند؛
 * مبلغ برگشتی به کیف پول جدا (s.refund) نگهداری و نمایش داده می‌شود تا آمار فروش/هزینه/سود به هم نریزد.
 */
export const costEff = (s: Svc) => s.cost;
/** قیمت فروش؛ فروش تست‌ها در صورت ثبت‌نشدن صفر است */
export const saleEff = (s: Svc) => (s.sale_price != null ? s.sale_price : s.is_test ? 0 : null);
export const profitOf = (s: Svc): number | null => {
  const c = costEff(s);
  const sale = saleEff(s);
  return sale != null && c != null ? sale - c : null;
};

/** مدت کل (روز) = فاصله ساخت تا انقضا؛ در نبود تاریخ، مقدار ثبت‌شده هنگام ساخت */
export function totalDays(s: Svc): number {
  if (s.created_at && s.expire && s.expire > s.created_at) return Math.round((s.expire - s.created_at) / 86400);
  return s.fin_day ?? 0;
}
/** حجم فروخته‌شده (بایت) = حجم کل فعلی اشتراک؛ نامحدود صفر است */
export const soldBytes = (s: Svc) => (s.unlimited ? 0 : s.data_limit || 0);

export interface PeriodStats {
  count: number; paidCount: number; testCount: number;
  sales: number; cost: number; profit: number;
  soldBytes: number; usedBytes: number; days: number;
  unrecorded: number; unlimitedCount: number;
  /** اشتراک‌های حذف‌شده این بازه: در جمع فروش/هزینه/سود هستند ولی در «تعداد» نیستند */
  deletedCount: number; deletedRefund: number; deletedRefundKnown: number;
}

export function periodStats(all: Svc[], range: Range): PeriodStats {
  const st: PeriodStats = { count: 0, paidCount: 0, testCount: 0, sales: 0, cost: 0, profit: 0, soldBytes: 0, usedBytes: 0, days: 0, unrecorded: 0, unlimitedCount: 0, deletedCount: 0, deletedRefund: 0, deletedRefundKnown: 0 };
  for (const s of all) {
    if (!inRange(s.created_at, range)) continue;
    // تعداد فقط اشتراک‌های موجود روی سرور را می‌شمارد؛ مبالغ شامل حذف‌شده‌ها هم می‌شود
    if (s.deleted) {
      st.deletedCount++;
      if (s.refund != null) {
        st.deletedRefund += s.refund;
        st.deletedRefundKnown++;
      }
    } else {
      st.count++;
      if (s.is_test) st.testCount++;
      else st.paidCount++;
    }
    const sale = saleEff(s);
    if (sale != null) st.sales += sale;
    const c = costEff(s);
    if (c != null) st.cost += c;
    const p = profitOf(s);
    if (p != null) st.profit += p;
    if (sale == null || s.cost == null) st.unrecorded++;
    if (!s.is_test && !s.deleted) {
      st.soldBytes += soldBytes(s);
      st.usedBytes += s.unlimited ? 0 : s.used_traffic;
      st.days += totalDays(s);
      if (s.unlimited) st.unlimitedCount++;
    }
  }
  return st;
}

export interface Bucket {
  label: string;
  start: number;
  end: number;
  count: number;
  soldGb: number;
  usedGb: number;
}

const sec = (d: Date) => Math.floor(d.getTime() / 1000);
const faDigits = (s: string) => s.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);

/** ستون‌های نمودار: ساعتی برای امروز، روزانه برای بازه‌های کوتاه، ماهانه برای بازه‌های بلند */
export function buildBuckets(all: Svc[], range: Range): Bucket[] {
  const paid = all.filter((s) => !s.is_test && !s.deleted && s.created_at);
  const nowS = nowSec();
  let from = range.from;
  let to = range.to ?? nowS + 1;
  if (from == null) {
    const min = paid.reduce((m, s) => Math.min(m, s.created_at!), nowS);
    from = min;
  }
  const spanDays = (to - from) / 86400;
  const unit: 'hour' | 'day' | 'month' = spanDays <= 1.01 ? 'hour' : spanDays <= 62 ? 'day' : 'month';
  const buckets: Bucket[] = [];
  const startDate = new Date(from * 1000);
  const push = (a: Date, b: Date, label: string) => buckets.push({ label, start: sec(a), end: sec(b), count: 0, soldGb: 0, usedGb: 0 });

  if (unit === 'hour') {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 0);
    for (let h = 0; h < 24; h++) {
      const a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);
      const b = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h + 1);
      push(a, b, faDigits(String(h)));
    }
  } else if (unit === 'day') {
    let d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    while (sec(d) < to && buckets.length < 70) {
      const nx = new Date(d);
      nx.setDate(nx.getDate() + 1);
      const j = dateToJalali(d);
      push(d, nx, faDigits(`${j.jm}/${j.jd}`));
      d = nx;
    }
  } else {
    let j = dateToJalali(startDate);
    let y = j.jy, m = j.jm;
    while (buckets.length < 120) {
      const a = jalaliToDate(y, m, 1);
      if (sec(a) >= to) break;
      const ny = m === 12 ? y + 1 : y;
      const nm = m === 12 ? 1 : m + 1;
      push(a, jalaliToDate(ny, nm, 1), `${JALALI_MONTHS[m - 1]}${buckets.length === 0 || m === 1 ? ' ' + faDigits(String(y).slice(2)) : ''}`);
      y = ny; m = nm;
    }
  }
  for (const s of paid) {
    const t = s.created_at!;
    const b = buckets.find((x) => t >= x.start && t < x.end);
    if (!b) continue;
    b.count++;
    b.soldGb += soldBytes(s) / GB;
    b.usedGb += Math.min(s.unlimited ? 0 : s.used_traffic, soldBytes(s)) / GB;
  }
  return buckets;
}

export interface Totals {
  total: number; active: number; expired: number; disabled: number; limited: number; onHold: number;
  usedBytes: number; expiringSoon: Svc[];
}
export function currentTotals(all: Svc[]): Totals {
  const now = nowSec();
  const t: Totals = { total: 0, active: 0, expired: 0, disabled: 0, limited: 0, onHold: 0, usedBytes: 0, expiringSoon: [] };
  for (const s of all) {
    if (s.deleted) continue;
    t.total++;
    t.usedBytes += s.used_traffic || 0;
    const e = effStatus(s, now);
    if (e === 'active') t.active++;
    else if (e === 'on_hold') t.onHold++;
    else if (e === 'expired') t.expired++;
    else if (e === 'disabled') t.disabled++;
    else if (e === 'limited') t.limited++;
    if ((e === 'active' || e === 'on_hold' || e === 'limited') && s.expire > now && s.expire - now <= 3 * 86400) t.expiringSoon.push(s);
  }
  t.expiringSoon.sort((a, b) => a.expire - b.expire);
  return t;
}
