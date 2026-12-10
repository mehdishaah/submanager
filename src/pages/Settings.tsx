import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, DatabaseBackup, Eye, EyeOff, FileClock, FolderOpen, KeyRound, PlugZap, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { Alert, Badge, Button, Card, Field, Input, Modal } from '../components/ui';
import { useApp } from '../store/AppContext';
import { api, ApiError, getMe, normalizeApiUrl, setApiConfig, validKeyFormat, type MeResult } from '../lib/api';
import { clearLogs, exportDb, listLogs, restoreDb } from '../lib/db';
import { downloadBlob, getSecret, isDesktop, openDataDir, platformInfo } from '../lib/platform';
import { fmtDateTime, num, toman } from '../lib/format';
import { logInfo } from '../lib/logger';

interface TestResult { ok: boolean; message: string; me?: MeResult; system?: { system?: string; ping?: number } }

export default function Settings() {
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
    void platformInfo().then(setInfo);
  }, []);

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
        /* اختیاری */
      }
      setResult({ ok: true, message: 'اتصال برقرار است و کلید معتبر است.', me: m, system });
    } catch (e) {
      setResult({ ok: false, message: e instanceof ApiError ? e.message : 'اتصال ناموفق بود.' });
    } finally {
      setApiConfig(apiUrl, savedKey); // برگرداندن تنظیمات ذخیره‌شده
      setTesting(false);
    }
  };

  const backup = () => {
    const d = new Date();
    const name = `subman-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.sqlite`;
    downloadBlob(exportDb(), name);
    toast('success', 'نسخه پشتیبان ذخیره شد (کلید API در آن نیست).');
  };
  const restore = async (f: File | undefined) => {
    if (!f) return;
    const ok = await confirm({
      title: 'بازیابی پایگاه داده', danger: true, confirmText: 'بازیابی',
      body: 'اطلاعات محلی فعلی (اشتراک‌ها، پلن‌ها، اطلاعات مالی و سوابق) با محتوای فایل پشتیبان جایگزین می‌شود. توصیه می‌شود ابتدا از وضعیت فعلی نسخه پشتیبان بگیرید. ادامه می‌دهید؟',
    });
    if (!ok) return;
    try {
      await restoreDb(new Uint8Array(await f.arrayBuffer()));
      toast('success', 'پایگاه داده بازیابی شد.');
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'بازیابی ناموفق بود؛ فایل معتبر نیست.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">تنظیمات</h1>
        <p className="mt-1 text-sm text-slate-500">اتصال به API، پشتیبان‌گیری و عیب‌یابی</p>
      </div>

      <Card className="p-6">
        <SectionTitle icon={<PlugZap className="size-5" />} title="اتصال به API" hint="آدرس و کلید را از بخش «دسترسی وبسرویس» ربات بردارید. فقط یک بار وارد می‌شوند." />
        <div className="mt-5 grid gap-4">
          <Field label="آدرس API" error={urlErr} hint="باید به /api/v1/ ختم شود؛ اسلش انتهایی خودکار اضافه می‌شود.">
            <Input dir="ltr" className="text-start" placeholder="https://example.com/api/v1/" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
          <Field label="کلید API" error={keyErr} hint={hasKey && !key ? 'یک کلید ذخیره شده است. برای تغییر، کلید جدید را وارد کنید؛ در غیر این صورت خالی بگذارید.' : undefined}>
            <div className="relative">
              <Input dir="ltr" className="pe-10 text-start font-mono" type={show ? 'text' : 'password'} placeholder={hasKey ? '••••••••••••••••••••••••••••••••' : 'کلید ۳۲ کاراکتری'} value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
              <button type="button" onClick={() => setShow(!show)} className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
            </div>
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={save} disabled={!dirty || !!urlErr || !!keyErr || !url.trim()}>ذخیره</Button>
            <Button icon={<ShieldCheck className="size-4" />} loading={testing} onClick={test} disabled={!!urlErr || !!keyErr}>تست اتصال</Button>
            <span className="ms-auto flex items-center gap-1.5 text-xs text-slate-500">
              <KeyRound className="size-3.5" />
              {isDesktop ? 'کلید با رمزنگاری ویندوز (DPAPI) ذخیره می‌شود' : 'نسخه مرورگر: کلید در حافظه مرورگر ذخیره می‌شود'}
            </span>
          </div>
          {result && (
            <Alert tone={result.ok ? 'green' : 'red'}>
              <div className="flex items-start gap-2">
                {result.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0" /> : <XCircle className="mt-1 size-4 shrink-0" />}
                <div>
                  <b>{result.message}</b>
                  {result.me && <div className="mt-1 text-xs">موجودی: {toman(result.me.balance)}{result.system?.system && ` · سرور سرویس‌ها: ${result.system.system === 'connected' ? 'متصل' : 'قطع'}`}{result.system?.ping != null && ` (${num(result.system.ping, 2)} ثانیه)`}</div>}
                  {result.ok && dirty && <div className="mt-1 text-xs">برای استفاده، «ذخیره» را بزنید.</div>}
                </div>
              </div>
            </Alert>
          )}
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-start justify-between">
          <SectionTitle icon={<RefreshCw className="size-5" />} title="اطلاعات حساب از API" hint={meAt ? `آخرین دریافت: ${fmtDateTime(meAt)} · محاسبه هزینه‌ها از همین قیمت‌های ذخیره‌شده انجام می‌شود` : 'پس از ذخیره تنظیمات دریافت می‌شود'} />
          <Button size="sm" loading={meLoading} onClick={() => void refreshMe()} disabled={!hasKey}>به‌روزرسانی</Button>
        </div>
        {me ? (
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <KvBlock title="کیف پول و قیمت‌ها" rows={[
              ['موجودی', toman(me.balance)], ['قیمت هر گیگ', toman(me.prices.per_gb)], ['قیمت هر روز', toman(me.prices.per_day)],
              ['هر روز نامحدود', me.prices.unlimited_per_day ? toman(me.prices.unlimited_per_day) : 'غیرفعال'], ['هزینه تست', toman(me.prices.test)],
              ['تعرفه اختصاصی', me.prices.custom ? 'بله' : 'خیر'],
            ]} />
            <KvBlock title="محدودیت‌های ساخت" rows={[
              ['حجم', `${num(me.limits.min_gig, 2)} تا ${num(me.limits.max_gig)} گیگ`], ['مدت', `${num(me.limits.min_day)} تا ${num(me.limits.max_day)} روز`],
              ['حداقل افزایش حجم', `${num(me.limits.min_add_gig)} گیگ`], ['حداقل افزایش مدت', `${num(me.limits.min_add_day)} روز`],
              ['اشتراک نامحدود', me.limits.unlimited_enabled ? 'فعال' : 'غیرفعال'],
            ]} />
            <KvBlock title="اشتراک تست" rows={[
              ['وضعیت', me.limits.test_enabled ? 'فعال' : 'غیرفعال'], ['حجم تست', `${num(me.limits.test_gig, 2)} گیگ`], ['مدت تست', `${num(me.limits.test_day)} روز`],
              ['استفاده‌شده', `${num(me.limits.tests_used)} از ${num(me.limits.max_tests)}`], ['اشتراک‌های API', me.services ? `${num(me.services.total)} (فعال: ${num(me.services.active)})` : '—'],
            ]} />
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">{hasKey ? (meLoading ? 'در حال دریافت…' : 'اطلاعات حساب هنوز دریافت نشده است.') : 'ابتدا اتصال را تنظیم کنید.'}</p>
        )}
      </Card>

      <Card className="p-6">
        <SectionTitle icon={<DatabaseBackup className="size-5" />} title="پایگاه داده محلی (SQLite)" hint="اشتراک‌ها، پلن‌ها، اطلاعات مالی، مشتریان و سوابق در این فایل ذخیره می‌شوند. کلید API در پشتیبان قرار نمی‌گیرد." />
        <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span className="text-slate-400">مسیر ذخیره: </span><span className="selectable ltr inline-block">{info?.dbPath ?? '…'}</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button icon={<DatabaseBackup className="size-4" />} onClick={backup}>تهیه نسخه پشتیبان</Button>
          <Button icon={<Upload className="size-4" />} onClick={() => fileRef.current?.click()}>بازیابی از پشتیبان</Button>
          <input ref={fileRef} type="file" accept=".sqlite,.db,.sqlite3" className="hidden" onChange={(e) => void restore(e.target.files?.[0])} />
          {isDesktop && <Button variant="ghost" icon={<FolderOpen className="size-4" />} onClick={() => void openDataDir()}>باز کردن پوشه داده</Button>}
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-start justify-between">
          <SectionTitle icon={<FileClock className="size-5" />} title="گزارش رویدادها" hint="برای عیب‌یابی؛ کلید API و لینک‌های اشتراک در لاگ ثبت نمی‌شوند." />
          <Button size="sm" onClick={() => setLogsOpen(true)}>مشاهده</Button>
        </div>
        <p className="mt-4 text-xs text-slate-400">نسخه نرم‌افزار: {info?.version ?? '—'}</p>
      </Card>
      <LogsModal open={logsOpen} onClose={() => setLogsOpen(false)} />
    </div>
  );
}

const SectionTitle = ({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) => (
  <div className="flex items-center gap-3">
    <div className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">{icon}</div>
    <div><h2 className="font-bold text-slate-900">{title}</h2>{hint && <p className="text-xs text-slate-500">{hint}</p>}</div>
  </div>
);
const KvBlock = ({ title, rows }: { title: string; rows: [string, string][] }) => (
  <div className="rounded-xl border border-slate-200">
    <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-600">{title}</div>
    <div className="divide-y divide-slate-100 text-[13px]">
      {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-2 px-4 py-2"><span className="text-slate-500">{k}</span><b className="text-slate-800">{v}</b></div>)}
    </div>
  </div>
);

function LogsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { confirm, toast } = useApp();
  const [rows, setRows] = useState<ReturnType<typeof listLogs>>([]);
  const load = () => setRows(listLogs(300));
  useEffect(() => {
    if (open) load();
  }, [open]);
  const clear = async () => {
    if (await confirm({ title: 'پاک کردن لاگ‌ها', danger: true, confirmText: 'پاک کن', body: 'همه گزارش‌های ثبت‌شده حذف شوند؟' })) {
      clearLogs();
      load();
      toast('info', 'لاگ‌ها پاک شد.');
    }
  };
  return (
    <Modal open={open} onClose={onClose} size="lg" title="گزارش رویدادها" footer={<><Button variant="ghost" onClick={() => downloadBlob(rows.map((r) => `${fmtDateTime(r.ts)} [${r.level}] ${r.msg}`).join('\n'), 'subman-log.txt', 'text/plain')}>ذخیره به‌صورت فایل</Button><Button variant="danger" onClick={clear}>پاک کردن</Button><Button onClick={onClose}>بستن</Button></>}>
      {rows.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">گزارشی ثبت نشده است.</p> : (
        <div className="selectable divide-y divide-slate-100 text-xs">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-3 py-2">
              <span className="w-28 shrink-0 text-slate-400">{fmtDateTime(r.ts)}</span>
              <Badge tone={r.level === 'error' ? 'red' : r.level === 'warn' ? 'amber' : 'gray'}>{r.level}</Badge>
              <span className="ltr flex-1 break-all text-start text-slate-700">{r.msg}</span>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
