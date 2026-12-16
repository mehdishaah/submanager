import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, PlugZap, ShieldCheck, XCircle } from 'lucide-react';
import { Alert, Button, Card, Field, Input } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { api, ApiError, getMe, normalizeApiUrl, setApiConfig, validKeyFormat, type MeResult } from '@/lib/api';
import { getSecret, platformInfo } from '@/lib/platform';
import { fmtDateTime, num, toman } from '@/lib/format';
import { logInfo } from '@/lib/logger';

interface TestResult {
  ok: boolean;
  message: string;
  me?: MeResult;
  system?: { system?: string; ping?: number };
}

/** صفحه تنظیمات موبایل — در فاز ۲ فقط کارت اتصال؛ در فاز ۷ کامل می‌شود */
export default function SettingsScreen() {
  const { apiUrl, hasKey, saveConfig, meLoading, meAt, refreshMe, toast } = useApp();
  const [url, setUrl] = useState(apiUrl);
  const [key, setKey] = useState('');
  const [show, setShow] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [info, setInfo] = useState<{ version: string; dbPath: string; secure: boolean } | null>(null);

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
              {meAt ? `آخرین دریافت: ${fmtDateTime(meAt)}` : 'پس از ذخیره تنظیمات دریافت می‌شود'}
            </p>
          </div>
          <Button size="sm" loading={meLoading} onClick={() => void refreshMe()} disabled={!hasKey}>
            به‌روزرسانی
          </Button>
        </div>
      </Card>

      <p className="px-1 text-[11px] text-slate-400">نسخه نرم‌افزار: {info?.version ?? '—'}</p>
    </div>
  );
}
