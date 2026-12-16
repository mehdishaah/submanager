import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { pushBackHandler } from '../native/app';

/**
 * شیت پایین موبایل (جای Modal مرکزی دسکتاپ).
 * z-40 انتخاب شده تا زیر Modal تأیید AppContext (z-50) و زیر توست‌ها (z-70) بماند.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  locked,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  locked?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  useEffect(() => {
    if (!open) return;
    return pushBackHandler(() => {
      if (!locked) onClose();
      return true;
    });
  }, [open, onClose, locked]);

  if (!open) return null;
  const maxH = { sm: 'max-h-[70dvh]', md: 'max-h-[88dvh]', lg: 'max-h-[94dvh]' }[size];
  return createPortal(
    <div className="fixed inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] sheet-backdrop" onClick={() => !locked && onClose()} />
      <div className={clsx('relative flex w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-pop sheet-in', maxH)}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 pb-3 pt-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold text-slate-900">{title}</h2>
            {subtitle && <div className="mt-0.5 text-[11px] text-slate-500">{subtitle}</div>}
          </div>
          <button
            onClick={onClose}
            disabled={locked}
            aria-label="بستن"
            className="tap-44 -me-1 grid size-9 shrink-0 place-items-center rounded-xl text-slate-400 active:bg-slate-100 disabled:opacity-40"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className="safe-bottom border-t border-slate-100 bg-slate-50/70 px-4 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
