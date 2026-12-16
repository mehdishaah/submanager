import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * ذخیره‌ی یک فایل در پوشه Cache اپ و باز کردن شیت اشتراک‌گذاری اندروید
 * تا کاربر خودش مقصد (Files/Downloads/Telegram و…) را انتخاب کند.
 * هیچ مجوز ذخیره‌سازی لازم نیست. `base64` بدون encoding نوشته می‌شود.
 */
export async function saveFileShare(name: string, base64: string, mime: string, title = 'ذخیره فایل'): Promise<void> {
  await Filesystem.writeFile({ path: name, data: base64, directory: Directory.Cache, recursive: true });
  const uri = await Filesystem.getUri({ path: name, directory: Directory.Cache });
  await Share.share({ title, url: uri.uri, dialogTitle: title, files: [uri.uri] });
  void mime;
}

/** کپی متن در کلیپ‌بورد؛ با fallback قدیمی برای WebView */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
