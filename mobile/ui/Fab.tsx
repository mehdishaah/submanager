import { PlusCircle } from 'lucide-react';

/** دکمه‌ی شناور «ساخت اشتراک» — بالای نوار پایین و با رعایت ناحیه‌ی امن */
export function Fab({ onClick, label = 'ساخت اشتراک', disabled }: { onClick: () => void; label?: string; disabled?: boolean }) {
  if (disabled) return null;
  return (
    <button
      onClick={onClick}
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 72px)' }}
      className="fixed end-4 z-40 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-indigo-600 to-violet-600 px-4 py-3 text-[13px] font-bold text-white shadow-lg shadow-indigo-600/30 active:scale-[.98]"
    >
      <PlusCircle className="size-5" />
      {label}
    </button>
  );
}
