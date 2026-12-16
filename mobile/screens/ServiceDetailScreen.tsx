import { useEffect, useMemo, useState } from 'react';
import { ArrowUpFromLine, CalendarPlus, ChevronRight, Copy, Link2, Power, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { Alert, Badge, Button, Card, Progress, Spinner } from '@/components/ui';
import { StatusBadge } from '@/components/common';
import { useApp } from '@/store/AppContext';
import { getService } from '@/lib/db';
import { refreshOne } from '@/lib/sync';
import { ApiError } from '@/lib/api';
import { effStatus, totalDays } from '@/lib/stats';
import { copyText } from '../native/files';
import { daysLeftText, fmtDateTime, gbText, num, toman } from '@/lib/format';
import { MobileQr } from './parts/MobileQr';
import { LedgerList } from './parts/LedgerList';
import { ActionSheet, type ActionKey } from './parts/ActionSheet';
import { EditForm } from './parts/EditForm';

/** صفحه تمام‌صفحه‌ی جزئیات اشتراک (جای Modal دسکتاپ) */
export default function ServiceDetailScreen({ username, onClose }: { username: string; onClose: () => void }) {
  const { version, toast } = useApp();
  const s = useMemo(() => getService(username), [username, version]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [action, setAction] = useState<ActionKey | null>(null);

  const load = async () => {
    // اشتراک حذف‌شده دیگر روی سرور نیست؛ درخواستی فرستاده نمی‌شود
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
  const links: string[] = s.links ? (JSON.parse(s.links) as string[]) : [];
  const e = effStatus(s);
  const pct = s.unlimited || !s.data_limit ? 0 : (s.used_traffic / s.data_limit) * 100;
  const dead = !!s.deleted;

  return (
    <div className="fixed inset-0 z-[35] overflow-y-auto bg-[#f3f5fa]">
      <header className="safe-top sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex h-14 items-center gap-2 px-2">
          <button onClick={onClose} aria-label="بازگشت" className="tap-44 grid size-10 place-items-center rounded-xl text-slate-500 active:bg-slate-100">
            <ChevronRight className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="ltr truncate font-mono text-[13px] font-bold text-slate-900">{s.username}</div>
            <div className="truncate text-[10px] text-slate-500">
              {loading ? (
                <span className="inline-flex items-center gap-1"><Spinner className="size-3" /> در حال دریافت اطلاعات زنده…</span>
              ) : dead ? (
                `حذف‌شده${s.deleted_at ? ` در ${fmtDateTime(s.deleted_at)}` : ''} · برگشت: ${s.refund != null ? toman(s.refund) : 'نامشخص'}`
              ) : s.fresh_at ? (
                `به‌روزرسانی زنده: ${fmtDateTime(s.fresh_at)}`
              ) : (
                'اطلاعات زنده دریافت نشده'
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <StatusBadge s={s} />
            <button onClick={() => void load()} disabled={loading} aria-label="تازه‌سازی" className="grid size-10 place-items-center rounded-xl text-slate-500 active:bg-slate-100 disabled:opacity-40">
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <div className="space-y-3 p-3 pb-10">
        {loadErr && <Alert tone="amber">{loadErr}</Alert>}
        {s.remote_missing && !dead ? <Alert tone="red">این اشتراک در API پیدا نشد؛ ممکن است خارج از نرم‌افزار حذف شده باشد.</Alert> : null}
        <div className="flex flex-wrap gap-1">
          {s.is_test ? <Badge tone="violet">تست</Badge> : <Badge tone="blue">پولی</Badge>}
          {s.unlimited ? <Badge tone="blue">نامحدود</Badge> : null}
          {dead && <Badge tone="red">حذف‌شده</Badge>}
          {s.plan_name && <Badge tone="gray">{s.plan_name}</Badge>}
        </div>

        {s.sub_link ? (
          <Card className="space-y-2.5 p-3">
            <MobileQr link={s.sub_link} username={s.username} />
            <div>
              <div className="mb-1 text-[10px] text-slate-500">ساب‌لینک</div>
              <input
                readOnly
                dir="ltr"
                value={s.sub_link}
                onFocus={(ev) => ev.target.select()}
                className="selectable h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-[10px] text-slate-600"
              />
            </div>
            {links.length > 0 && (
              <Button
                size="sm"
                className="w-full"
                variant="secondary"
                icon={<Copy className="size-4" />}
                onClick={async () => toast((await copyText(links.join('\n'))) ? 'success' : 'error', 'کانفیگ‌های تکی کپی شد.')}
              >
                کپی کانفیگ‌های تکی ({num(links.length)})
              </Button>
            )}
          </Card>
        ) : (
          <Alert tone="amber">ساب‌لینک هنوز دریافت نشده است. «تازه‌سازی» را بزنید.</Alert>
        )}

        <Card className="p-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-[10px] text-slate-500">حجم مصرف‌شده</div>
              <div className="text-xl font-extrabold tabular-nums text-slate-900">{gbText(s.used_traffic)}</div>
            </div>
            <div className="text-end text-[10px] leading-5 text-slate-500">
              <div>حجم کل: <b className="text-slate-800">{s.unlimited ? 'نامحدود' : gbText(s.data_limit)}</b></div>
              <div>باقی‌مانده: <b className="text-slate-800">{s.unlimited ? '—' : gbText(s.remaining ?? Math.max(0, s.data_limit - s.used_traffic))}</b></div>
            </div>
          </div>
          <Progress className="mt-2 !h-2" value={pct} tone={pct > 90 ? 'rose' : pct > 70 ? 'amber' : 'indigo'} />
        </Card>

        <div className="grid grid-cols-2 gap-2">
          <Info label="تاریخ شروع (ساخت)" value={fmtDateTime(s.created_at)} />
          <Info label="تاریخ پایان" value={s.expire ? fmtDateTime(s.expire) : 'بدون تاریخ'} sub={e === 'expired' ? 'منقضی شده' : daysLeftText(s.expire)} />
          <Info label="مدت اشتراک" value={totalDays(s) ? `${num(totalDays(s))} روز` : '—'} />
          <Info label="پلن" value={s.plan_name || 'بدون پلن'} />
          <Info label="آخرین اتصال" value={s.online_at ? fmtDateTime(s.online_at) : 'ثبت نشده'} />
          <Info label="آخرین برنامه" value={s.last_client || '—'} ltr />
        </div>

        <EditForm key={s.username} s={s} />

        {!dead && (
          <Card className="p-3">
            <h3 className="mb-2 text-[13px] font-bold text-slate-800">عملیات روی این اشتراک</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="soft" className="!h-11" icon={<ArrowUpFromLine className="size-4" />} onClick={() => setAction('size')} disabled={!!s.unlimited}>
                افزایش حجم
              </Button>
              <Button variant="soft" className="!h-11" icon={<CalendarPlus className="size-4" />} onClick={() => setAction('time')}>
                افزایش مدت
              </Button>
              <Button variant="soft" className="!h-11" icon={<RotateCcw className="size-4" />} onClick={() => setAction('renew')}>
                تمدید
              </Button>
              <Button variant="secondary" className="!h-11" icon={<Power className="size-4" />} onClick={() => setAction('status')}>
                {e === 'disabled' ? 'فعال‌سازی' : 'غیرفعال‌سازی'}
              </Button>
              <Button variant="secondary" className="!h-11" icon={<Link2 className="size-4" />} onClick={() => setAction('link')}>
                تغییر لینک
              </Button>
              <Button variant="danger" className="!h-11" icon={<Trash2 className="size-4" />} onClick={() => setAction('delete')}>
                حذف اشتراک
              </Button>
            </div>
            {s.unlimited ? <p className="mt-2 text-[10px] text-slate-500">به اشتراک نامحدود حجم اضافه نمی‌شود (محدودیت API).</p> : null}
          </Card>
        )}

        <LedgerList username={s.username} />
      </div>

      {action && <ActionSheet s={s} action={action} onClose={() => setAction(null)} onDeleted={onClose} />}
    </div>
  );
}

function Info({ label, value, sub, ltr }: { label: string; value: string; sub?: string; ltr?: boolean }) {
  return (
    <div className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/70">
      <div className="text-[10px] text-slate-500">{label}</div>
      <div className={`mt-0.5 truncate text-[12px] font-semibold text-slate-800 ${ltr ? 'ltr text-end' : ''}`} title={value}>
        {value}
      </div>
      {sub && <div className="text-[10px] text-slate-400">{sub}</div>}
    </div>
  );
}
