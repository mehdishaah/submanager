import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, DatabaseBackup, Eye, EyeOff, FileClock, KeyRound, PlugZap, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { Alert, Badge, Button, Card, Field, Input } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { api, ApiError, getMe, normalizeApiUrl, setApiConfig, validKeyFormat, type MeResult } from '@/lib/api';
import { clearLogs, exportDb, listLogs, restoreDb } from '@/lib/db';
import { getSecret, platformInfo } from '@/lib/platform';
import { fmtDateTime, num, toman } from '@/lib/format';
import { logInfo } from '@/lib/logger';
import { Sheet } from '../ui/Sheet';
import { bytesToBase64, saveFileShare, textToBase64 } from '../native/files';

interface TestResult {
  ok: boolean;
  message: string;
  me?: MeResult;
  system?: { system?: string; ping?: number };
}

/** صفحه تنظیمات موبایل — در فاز ۲ فقط کارت اتصال؛ در فاز ۷ کامل می‌شود */
export default function SettingsScreen() {
  const { apiUrl, hasKey, saveConfig, me, meLoading, meAt, refreshMe, toast, confirm } = useApp();
  const [url, setUrl] = useState(apiUrl);
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [info, setInfo] = useState<{ version: string; dbPath: string; secure: boolean } | null>(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void platformInfo().then((i) => setInfo({ version: i.version, dbPath: i.dbPath, secure: i.secure }));
  }, []);
  useEffect(() => setUrl(apiUrl), [apiUrl]);

  const urlErr = (() => {
    if (!url.trim()) return '';
    try {
      return new URL(normalizeApiUrl(url)).hostname ? '' : 'آدرس معتبر نیست';
    } catch {
      return 'آدرس معتبر نیست';
    }
  })();
  const keyErr = key.trim() && !validKeyFormat(key) ? 'کلید باید ۳۲ کاراکتر (حرف انگلیسی و عدد) باشد' : '';
  const dirty = normalizeApiUrl(url) !== apiUrl || key.trim() !== '';

  const save = async () => {
    if (urlErr || keyErr || !url.trim()) return;
    await saveConfig(url, key.trim() ? key : null);
    setKey('');
    setResult(null);
    toast('success', 'تنظیمات ذخیره شد.');
    logInfo('تنظیمات API ذخیره شد');
    void refreshMe();
  };

  const test = async () => {
    if (urlErr || keyErr) return;
    setTesting(true);
    setResult(null);
    const savedKey = await getSecret();
    const useKey = key.trim() || savedKey;
    if (!url.trim() || !useKey) {
      setResult({ ok: false, message: 'آدرس API و کلید را وارد کنید.' });
      setTesting(false);
      return;
    }
    setApiConfig(url, useKey);
    try {
      const m = (await getMe()).result;
      let system: TestResult['system'];
      try {
        system = (await api<{ system?: string; ping?: number }>('status', {}, { http: 'GET', timeout: 20000 })).result;
      } catch {
        /* وضعیت سرور اختیاری است */
      }
      setResult({ ok: true, message: 'اتصال برقرار است و کلید معتبر است.', me: m, system });
    } catch (e) {
      setResult({ ok: false, message: e instanceof ApiError ? e.message : 'اتصال ناموفق بود.' });
    } finally {
      setApiConfig(apiUrl, savedKey);
      setTesting(false);
    }
  };

  const backup = async () => {
    const d = new Date();
    const name = `subman-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.sqlite`;
    try {
      await saveFileShare(name, bytesToBase64(exportDb()), 'application/vnd.sqlite3', 'ذخیره نسخه پشتیبان');
      toast('success', 'نسخه پشتیبان آماده است (کلید API در آن نیست).');
    } catch (e) {
      console.error(e);
      toast('error', 'تهیه نسخه پشتیبان ممکن نشد.');
    }
  };

  const restore = async (f: File | undefined) => {
    if (!f) return;
    const ok = await confirm({
      title: 'بازیابی پایگاه داده',
      danger: true,
      confirmText: 'بازیابی',
      body: 'اطلاعات محلی فعلی (اشتراک‌ها، پلن‌ها، اطلاعات مالی و سوابق) با محتوای فایل پشتیبان جایگزین می‌شود. ادامه می‌دهید؟',
    });
    if (!ok) {
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    try {
      await restoreDb(new Uint8Array(await f.arrayBuffer()));
      toast('success', 'پایگاه داده بازیابی شد.');
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'بازیابی ناموفق بود؛ فایل معتبر نیست.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <PlugZap className="size-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900">اتصال به API</h2>
            <p className="text-[11px] leading-5 text-slate-500">آدرس و کلید را از بخش «دسترسی وب‌سرویس» ربات بردارید.</p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <Field label="آدرس API" error={urlErr} hint="باید به /api/v1/ ختم شود؛ https و اسلش انتهایی خودکار اضافه می‌شود.">
            <Input
              dir="ltr"
              className="text-start"
              placeholder="https://example.com/api/v1/"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </Field>
          <Field
            label="کلید API"
            error={keyErr}
            hint={hasKey && !key ? 'یک کلید ذخیره شده است. برای تغییر، کلید جدید را وارد کنید؛ در غیر این صورت خالی بگذارید.' : undefined}
          >
            <div className="relative">
              <Input
                dir="ltr"
                className="pe-10 text-start font-mono"
                type={show ? 'text' : 'password'}
                placeholder={hasKey ? '••••••••••••••••••••••••••••••••' : 'کلید ۳۲ کاراکتری'}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 active:bg-slate-100"
                aria-label={show ? 'پنهان کردن کلید' : 'نمایش کلید'}
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={save} disabled={!dirty || !!urlErr || !!keyErr || !url.trim()}>
              ذخیره
            </Button>
            <Button icon={<ShieldCheck className="size-4" />} loading={testing} onClick={test} disabled={!!urlErr || !!keyErr}>
              تست اتصال
            </Button>
            <span className="ms-auto flex items-center gap-1.5 text-[11px] text-slate-500">
              <KeyRound className="size-3.5" />
              {info?.secure ? 'کلید در حافظه امن اندروید ذخیره می‌شود' : 'کلید در حافظه محلی برنامه ذخیره می‌شود'}
            </span>
          </div>

          {result && (
            <Alert tone={result.ok ? 'green' : 'red'}>
              <div className="flex items-start gap-2">
                {result.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <XCircle className="mt-0.5 size-4 shrink-0" />}
                <div>
                  <b>{result.message}</b>
                  {result.me && (
                    <div className="mt-1 text-xs">
                      موجودی: {toman(result.me.balance)}
                      {result.system?.system && ` · سرور سرویس‌ها: ${result.system.system === 'connected' ? 'متصل' : 'قطع'}`}
                      {result.system?.ping != null && ` (${num(result.system.ping, 2)} ثانیه)`}
                    </div>
                  )}
                  {result.ok && dirty && <div className="mt-1 text-xs">برای استفاده، «ذخیره» را بزنید.</div>}
                </div>
              </div>
            </Alert>
          )}
        </div>
      </Card>

      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">اطلاعات حساب از API</h2>
            <p className="text-[11px] leading-5 text-slate-500">
              {meAt ? `آخرین دریافت: ${fmtDateTime(meAt)} · محاسبه هزینه‌ها از همین قیمت‌ها انجام می‌شود` : 'پس از ذخیره تنظیمات دریافت می‌شود'}
            </p>
          </div>
          <Button size="sm" loading={meLoading} onClick={() => void refreshMe()} disabled={!hasKey} icon={<RefreshCw className="size-4" />}>
            به‌روزرسانی
          </Button>
        </div>
        {me ? (
          <div className="mt-3 space-y-2">
            <KvBlock
              title="کیف پول و قیمت‌ها"
              rows={[
                ['موجودی', toman(me.balance)],
                ['قیمت هر گیگ', toman(me.prices.per_gb)],
                ['قیمت هر روز', toman(me.prices.per_day)],
                ['هر روز نامحدود', me.prices.unlimited_per_day ? toman(me.prices.unlimited_per_day) : 'غیرفعال'],
                ['هزینه تست', toman(me.prices.test)],
                ['تعرفه اختصاصی', me.prices.custom ? 'بله' : 'خیر'],
              ]}
            />
            <KvBlock
              title="محدودیت‌های ساخت"
              rows={[
                ['حجم', `${num(me.limits.min_gig, 2)} تا ${num(me.limits.max_gig)} گیگ`],
                ['مدت', `${num(me.limits.min_day)} تا ${num(me.limits.max_day)} روز`],
                ['حداقل افزایش حجم', `${num(me.limits.min_add_gig)} گیگ`],
                ['حداقل افزایش مدت', `${num(me.limits.min_add_day)} روز`],
                ['اشتراک نامحدود', me.limits.unlimited_enabled ? 'فعال' : 'غیرفعال'],
              ]}
            />
            <KvBlock
              title="اشتراک تست"
              rows={[
                ['وضعیت', me.limits.test_enabled ? 'فعال' : 'غیرفعال'],
                ['حجم تست', `${num(me.limits.test_gig, 2)} گیگ`],
                ['مدت تست', `${num(me.limits.test_day)} روز`],
                ['استفاده‌شده', `${num(me.limits.tests_used)} از ${num(me.limits.max_tests)}`],
                ['اشتراک‌های API', me.services ? `${num(me.services.total)} (فعال: ${num(me.services.active)})` : '—'],
              ]}
            />
          </div>
        ) : (
          <p className="mt-3 text-[11px] text-slate-500">{hasKey ? (meLoading ? 'در حال دریافت…' : 'اطلاعات حساب هنوز دریافت نشده است.') : 'ابتدا اتصال را تنظیم کنید.'}</p>
        )}
      </Card>

      <Card className="p-4">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <DatabaseBackup className="size-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900">پایگاه داده محلی (SQLite)</h2>
            <p className="text-[11px] leading-5 text-slate-500">کلید API در پشتیبان قرار نمی‌گیرد.</p>
          </div>
        </div>
        <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <span className="text-slate-400">مسیر ذخیره: </span>
          <span className="selectable">{info?.dbPath ?? '…'}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button className="flex-1" icon={<DatabaseBackup className="size-4" />} onClick={() => void backup()}>
            نسخه پشتیبان
          </Button>
          <Button className="flex-1" icon={<Upload className="size-4" />} onClick={() => fileRef.current?.click()}>
            بازیابی از فایل
          </Button>
          <input ref={fileRef} type="file" accept=".sqlite,.db,.sqlite3" className="hidden" onChange={(e) => void restore(e.target.files?.[0])} />
        </div>
        <p className="mt-2 text-[10px] leading-5 text-slate-400">پس از تهیه پشتیبان، در شیت اندروید مقصد (Files/Downloads/Telegram) را انتخاب کنید.</p>
      </Card>

      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileClock className="size-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900">گزارش رویدادها</h2>
              <p className="text-[11px] leading-5 text-slate-500">کلید API و لینک‌ها در لاگ ثبت نمی‌شوند.</p>
            </div>
          </div>
          <Button size="sm" onClick={() => setLogsOpen(true)}>
            مشاهده
          </Button>
        </div>
      </Card>

      <p className="px-1 pb-2 text-[11px] text-slate-400">نسخه نرم‌افزار: {info?.version ?? '—'}</p>

      <LogsSheet open={logsOpen} onClose={() => setLogsOpen(false)} />
    </div>
  );
}

function KvBlock({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-600">{title}</div>
      <div className="divide-y divide-slate-100 text-[12px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2 px-3 py-1.5">
            <span className="text-slate-500">{k}</span>
            <b className="text-slate-800">{v}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/** گزارش رویدادها: مشاهده، ذخیره به فایل، پاک کردن (همه با تأیید) */
function LogsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { confirm, toast } = useApp();
  const [rows, setRows] = useState<ReturnType<typeof listLogs>>([]);

  useEffect(() => {
    if (open) setRows(listLogs(300));
  }, [open]);

  const save = async () => {
    const text = rows.map((r) => `${fmtDateTime(r.ts)} [${r.level}] ${r.msg}`).join('\n');
    try {
      await saveFileShare('subman-log.txt', textToBase64(text), 'text/plain', 'ذخیره فایل لاگ');
      toast('success', 'فایل لاگ آماده ذخیره است.');
    } catch {
      toast('error', 'ذخیره فایل لاگ ممکن نشد.');
    }
  };

  const clear = async () => {
    if (await confirm({ title: 'پاک کردن لاگ‌ها', danger: true, confirmText: 'پاک کن', body: 'همه گزارش‌های ثبت‌شده حذف شوند؟' })) {
      clearLogs();
      setRows([]);
      toast('info', 'لاگ‌ها پاک شد.');
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      title="گزارش رویدادها"
      footer={
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => void save()} disabled={!rows.length} className="flex-1">
            ذخیره فایل
          </Button>
          <Button size="sm" variant="danger" onClick={() => void clear()} disabled={!rows.length} className="flex-1">
            پاک کردن
          </Button>
          <Button size="sm" onClick={onClose} className="flex-1">
            بستن
          </Button>
        </div>
      }
    >
      {rows.length === 0 ? (
        <p className="py-8 text-center text-[12px] text-slate-400">گزارشی ثبت نشده است.</p>
      ) : (
        <div className="selectable divide-y divide-slate-100 text-[10px]">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-2 py-1.5">
              <span className="w-24 shrink-0 text-slate-400">{fmtDateTime(r.ts)}</span>
              <Badge tone={r.level === 'error' ? 'red' : r.level === 'warn' ? 'amber' : 'gray'}>{r.level}</Badge>
              <span className="ltr flex-1 break-all text-start text-slate-700">{r.msg}</span>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

