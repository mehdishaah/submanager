import { dateToJalali } from './jalali';

export const GB = 1073741824;

const toFaDigits = (s: string) => s.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);

export function num(n: number | null | undefined, maxFrac = 0): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: maxFrac }).format(n);
}
export const toman = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : `${num(Math.round(n))} تومان`);
export function gbText(bytes: number | null | undefined, maxFrac = 2): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  return `${num(bytes / GB, maxFrac)} گیگ`;
}
export function sizeText(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  if (bytes >= GB * 0.95) return `${num(bytes / GB, 2)} گیگ`;
  return `${num(bytes / 1048576, 1)} مگ`;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function fmtDate(ts: number | null | undefined): string {
  if (!ts) return '—';
  const d = new Date(ts * 1000);
  const j = dateToJalali(d);
  return toFaDigits(`${j.jy}/${pad(j.jm)}/${pad(j.jd)}`);
}
export function fmtDateTime(ts: number | null | undefined): string {
  if (!ts) return '—';
  const d = new Date(ts * 1000);
  return `${fmtDate(ts)} ${toFaDigits(`${pad(d.getHours())}:${pad(d.getMinutes())}`)}`;
}
export const nowSec = () => Math.floor(Date.now() / 1000);

export function daysLeftOf(expire: number | null | undefined, now = nowSec()): number | null {
  if (!expire) return null;
  return (expire - now) / 86400;
}
export function daysLeftText(expire: number | null | undefined): string {
  const d = daysLeftOf(expire);
  if (d == null) return 'بدون تاریخ';
  if (d <= 0) return 'پایان‌یافته';
  if (d < 1) return 'کمتر از یک روز';
  return `${num(Math.floor(d))} روز مانده`;
}
export function parseNum(s: string): number {
  const t = s
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٬,،\s]/g, '')
    .replace('٫', '.');
  return t === '' ? NaN : Number(t);
}
export const thousands = (v: number | string) => (v === '' || v == null || Number.isNaN(Number(v)) ? '' : new Intl.NumberFormat('en-US').format(Number(v)));
