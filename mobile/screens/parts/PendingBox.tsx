import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Alert, Button } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { checkPending, dismissPending, linkPending, type PendingCheck } from '@/lib/ops';
import { fmtDate, fmtDateTime, gbText, toman } from '@/lib/format';
import type { PendingCreate } from '@/lib/db';

/** جعبه‌ی «ساخت نامشخص»: بررسی، اتصال به اشتراک پیدا‌شده، یا بستن */
export function PendingBox({ p }: { p: PendingCreate }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<PendingCheck | null>(null);

  const check = async () => {
    setBusy(true);
    try {
      setRes(await checkPending(p));
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'بررسی ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Alert tone="amber">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <b className="text-[13px]">
            <AlertTriangle className="me-1.5 inline size-4" />
            ساخت اشتراک {p.is_test ? 'تست' : 'پولی'} با نتیجه نامشخص
          </b>
          <div className="mt-0.5 text-[11px] text-amber-900/80">
            {fmtDateTime(p.started_at)}
            {p.customer ? ` · ${p.customer}` : ''}
          </div>
          <div className="mt-1 text-[11px] leading-5">ارتباط حین ساخت قطع شد؛ برای جلوگیری از اشتراک تکراری درخواست دوباره ارسال نمی‌شود.</div>
        </div>
        <Button size="sm" variant="primary" loading={busy} onClick={check}>
          بررسی وضعیت
        </Button>
      </div>

      {res && (
        <div className="mt-3 space-y-2 rounded-xl bg-white/70 p-2.5">
          {res.balanceDiff != null && (
            <div className="text-[11px]">
              تغییر موجودی از زمان درخواست: <b>{toman(res.balanceDiff)}</b>
              {res.balanceDiff <= 0 && ' (کاهشی دیده نشد)'}
            </div>
          )}
          {res.candidates.length === 0 ? (
            <div className="text-[11px] leading-5">اشتراک جدیدی پیدا نشد؛ احتمالاً ساخته نشده است. (فهرست API ممکن است چند دقیقه دیرتر به‌روز شود.)</div>
          ) : (
            res.candidates.map((c) => (
              <div key={c.username} className="rounded-lg border border-amber-200 bg-white p-2.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="ltr truncate font-mono font-bold">{c.username}</span>
                  <span className="shrink-0 text-slate-500">{gbText(c.data_limit)} · {fmtDate(c.created_at)}</span>
                </div>
                <Button
                  size="sm"
                  variant="success"
                  className="mt-2 w-full"
                  onClick={() => {
                    linkPending(p, c.username, res.candidates.length === 1 ? res.balanceDiff : null);
                    toast('success', 'اشتراک به این درخواست متصل و اطلاعات مالی ثبت شد.');
                  }}
                >
                  همین است؛ ثبت کن
                </Button>
              </div>
            ))
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={check} loading={busy}>
              بررسی مجدد
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                dismissPending(p);
                toast('info', 'این درخواست بسته شد.');
              }}
            >
              ساخته نشده؛ بستن
            </Button>
          </div>
        </div>
      )}
    </Alert>
  );
}
