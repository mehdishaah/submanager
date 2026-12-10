import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { Loader2, X } from 'lucide-react';
import { parseNum, thousands } from '../lib/format';

// ───────── دکمه ─────────
type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success' | 'soft';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-gradient-to-l from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-500/30 hover:brightness-110',
  secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300',
  soft: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-500/20',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
  ghost: 'text-slate-600 hover:bg-slate-100',
};
export function Button({ variant = 'secondary', size = 'md', loading, icon, children, className, disabled, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm',
        VARIANTS[variant],
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={clsx('rounded-2xl bg-white border border-slate-200/70 shadow-card', className)}>{children}</div>
);

// ───────── نشان ─────────
const TONES: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/15',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  gray: 'bg-slate-100 text-slate-600 ring-slate-500/10',
};
export const Badge = ({ tone = 'gray', children, className }: { tone?: keyof typeof TONES; children: ReactNode; className?: string }) => (
  <span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap', TONES[tone], className)}>{children}</span>
);

// ───────── فرم ─────────
const inputCls = 'w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 disabled:bg-slate-50 disabled:text-slate-500';
export const Field = ({ label, hint, error, children, className }: { label?: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) => (
  <label className={clsx('block', className)}>
    {label && <span className="mb-1.5 block text-[13px] font-medium text-slate-700">{label}</span>}
    {children}
    {error ? <span className="mt-1 block text-xs text-rose-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
  </label>
);
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(inputCls, className)} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(inputCls, 'pe-8 appearance-auto', className)} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(inputCls, 'h-auto min-h-20 py-2 resize-y', className)} />;

/** ورودی عددی؛ ارقام فارسی را می‌پذیرد. مقدار برگشتی: عدد یا null (خالی) */
export function NumberInput({ value, onChange, money, suffix, placeholder, className, disabled, autoFocus }: {
  value: number | null; onChange: (v: number | null) => void; money?: boolean; suffix?: string; placeholder?: string; className?: string; disabled?: boolean; autoFocus?: boolean;
}) {
  const [text, setText] = useState(value == null ? '' : money ? thousands(value) : String(value));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setText(value == null ? '' : money ? thousands(value) : String(value));
    }
  }, [value, money]);
  return (
    <div className="relative">
      <input
        dir="ltr"
        inputMode="decimal"
        autoFocus={autoFocus}
        disabled={disabled}
        placeholder={placeholder}
        className={clsx(inputCls, 'text-start tabular-nums', suffix && 'pr-14', className)}
        value={text}
        onChange={(e) => {
          const raw = e.target.value;
          const v = parseNum(raw);
          if (raw.trim() === '') {
            setText('');
            last.current = null;
            onChange(null);
            return;
          }
          if (Number.isNaN(v) || (money && v < 0)) return;
          const endsDot = /[.٫]$/.test(raw.trim());
          setText(money ? thousands(v) : endsDot ? `${v}.` : /\.\d*0$/.test(raw.replace('٫', '.')) ? raw.replace('٫', '.') : String(v));
          last.current = v;
          onChange(v);
        }}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{suffix}</span>}
    </div>
  );
}

// ───────── پنجره ─────────
export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', locked }: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'; locked?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !locked && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose, locked]);
  if (!open) return null;
  const w = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 anim-fade" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={() => !locked && onClose()} />
      <div className={clsx('relative flex max-h-[92vh] w-full flex-col rounded-2xl bg-white shadow-pop anim-pop', w)}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} disabled={locked} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40" aria-label="بستن">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 rounded-b-2xl">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Progress({ value, tone = 'indigo', className }: { value: number; tone?: 'indigo' | 'amber' | 'rose' | 'emerald'; className?: string }) {
  const c = { indigo: 'bg-indigo-500', amber: 'bg-amber-500', rose: 'bg-rose-500', emerald: 'bg-emerald-500' }[tone];
  return (
    <div className={clsx('h-1.5 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className={clsx('h-full rounded-full transition-all', c)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export const Spinner = ({ className }: { className?: string }) => <Loader2 className={clsx('size-5 animate-spin text-indigo-500', className)} />;

export const EmptyState = ({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
    <div className="grid size-16 place-items-center rounded-2xl bg-slate-100 text-slate-400">{icon}</div>
    <div className="text-base font-semibold text-slate-700">{title}</div>
    {hint && <div className="max-w-sm text-sm text-slate-500">{hint}</div>}
    {action}
  </div>
);

export const Alert = ({ tone = 'blue', children, className }: { tone?: 'blue' | 'amber' | 'red' | 'green'; children: ReactNode; className?: string }) => {
  const t = { blue: 'bg-sky-50 text-sky-800 border-sky-200', amber: 'bg-amber-50 text-amber-900 border-amber-200', red: 'bg-rose-50 text-rose-800 border-rose-200', green: 'bg-emerald-50 text-emerald-800 border-emerald-200' }[tone];
  return <div className={clsx('rounded-xl border px-4 py-3 text-sm leading-6', t, className)}>{children}</div>;
};

export const Stat = ({ label, value, sub, icon, tone = 'indigo' }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet' | 'slate' }) => {
  const t = { indigo: 'bg-indigo-50 text-indigo-600', emerald: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600', rose: 'bg-rose-50 text-rose-600', sky: 'bg-sky-50 text-sky-600', violet: 'bg-violet-50 text-violet-600', slate: 'bg-slate-100 text-slate-600' }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">{label}</div>
          <div className="mt-1.5 whitespace-nowrap text-[17px] font-extrabold text-slate-900 tabular-nums">{value}</div>
          {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
        </div>
        {icon && <div className={clsx('grid size-10 shrink-0 place-items-center rounded-xl', t)}>{icon}</div>}
      </div>
    </Card>
  );
};
