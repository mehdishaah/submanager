import { dateToJalali, jalaliToDate } from './jalali';

export type PeriodKey = 'today' | 'week' | 'month' | 'all' | 'custom';

export interface Range {
  key: PeriodKey;
  /** ثانیه یونیکس؛ null = از ابتدا */
  from: number | null;
  /** ثانیه یونیکس (انحصاری)؛ null = تا اکنون */
  to: number | null;
  label: string;
}

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: 'امروز',
  week: 'این هفته',
  month: 'این ماه',
  all: 'کل دوره',
  custom: 'بازه دلخواه',
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sec = (d: Date) => Math.floor(d.getTime() / 1000);

export interface CustomRange {
  from: { y: number; m: number; d: number };
  to: { y: number; m: number; d: number };
}

export function defaultCustom(): CustomRange {
  const t = dateToJalali(new Date());
  return { from: { y: t.jy, m: t.jm, d: 1 }, to: { y: t.jy, m: t.jm, d: t.jd } };
}

export function getRange(key: PeriodKey, custom?: CustomRange): Range {
  const now = new Date();
  const today = startOfDay(now);
  switch (key) {
    case 'today': {
      const to = new Date(today);
      to.setDate(to.getDate() + 1);
      return { key, from: sec(today), to: sec(to), label: PERIOD_LABELS[key] };
    }
    case 'week': {
      // هفته ایرانی از شنبه شروع می‌شود
      const offset = (today.getDay() + 1) % 7;
      const from = new Date(today);
      from.setDate(from.getDate() - offset);
      const to = new Date(from);
      to.setDate(to.getDate() + 7);
      return { key, from: sec(from), to: sec(to), label: PERIOD_LABELS[key] };
    }
    case 'month': {
      const j = dateToJalali(now);
      const from = jalaliToDate(j.jy, j.jm, 1);
      const ny = j.jm === 12 ? j.jy + 1 : j.jy;
      const nm = j.jm === 12 ? 1 : j.jm + 1;
      const to = jalaliToDate(ny, nm, 1);
      return { key, from: sec(from), to: sec(to), label: PERIOD_LABELS[key] };
    }
    case 'custom': {
      const c = custom ?? defaultCustom();
      const from = jalaliToDate(c.from.y, c.from.m, c.from.d);
      const to = jalaliToDate(c.to.y, c.to.m, c.to.d);
      to.setDate(to.getDate() + 1);
      return { key, from: sec(from), to: sec(to), label: PERIOD_LABELS[key] };
    }
    default:
      return { key: 'all', from: null, to: null, label: PERIOD_LABELS.all };
  }
}

export const inRange = (ts: number | null | undefined, r: Range) => {
  if (r.from == null && r.to == null) return true;
  if (!ts) return false;
  if (r.from != null && ts < r.from) return false;
  if (r.to != null && ts >= r.to) return false;
  return true;
};
