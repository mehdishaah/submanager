import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download } from 'lucide-react';
import { Button } from '@/components/ui';
import { useApp } from '@/store/AppContext';
import { copyText, saveFileShare } from '../../native/files';

/**
 * QR اختصاصی موبایل: ساخت تصویر با qrcode و ذخیره/ارسال با Filesystem + Share.
 * (کامپوننت QrPanel دسکتاپ از downloadBlob استفاده می‌کند که در WebView کار نمی‌کند.)
 */
export function MobileQr({ link, username, size = 160 }: { link: string; username: string; size?: number }) {
  const { toast } = useApp();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(link, { width: 640, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } })
      .then((d) => alive && setUrl(d))
      .catch(() => alive && setUrl(''));
    return () => {
      alive = false;
    };
  }, [link]);

  const save = async () => {
    if (!url) return;
    setBusy(true);
    try {
      const base64 = url.split(',')[1] ?? '';
      await saveFileShare(`${username}-qr.png`, base64, 'image/png', 'ذخیره QR Code');
      toast('success', 'فایل QR آماده است؛ محل ذخیره را انتخاب کنید.');
    } catch {
      toast('error', 'ذخیره QR ممکن نشد.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const ok = await copyText(link);
    toast(ok ? 'success' : 'error', ok ? 'ساب‌لینک کپی شد.' : 'کپی انجام نشد.');
  };

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {url ? <img src={url} width={size} height={size} alt="QR Code ساب‌لینک" className="rounded-lg" /> : <div className="animate-pulse rounded-lg bg-slate-100" style={{ width: size, height: size }} />}
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="soft" icon={<Download className="size-4" />} loading={busy} onClick={save}>
          ذخیره QR
        </Button>
        <Button size="sm" variant="soft" icon={<Copy className="size-4" />} onClick={copy}>
          کپی لینک
        </Button>
      </div>
    </div>
  );
}
