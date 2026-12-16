import { registerPlugin } from '@capacitor/core';

/**
 * پلاگین بومی کوچک «SecureKey» (کد اندروید در فاز ۸ اضافه می‌شود):
 * کلید API با AES/GCM و کلید ۲۵۶ بیتی داخل AndroidKeyStore ذخیره می‌شود.
 * اگر پلاگین در دسترس نباشد (نسخه وب/پیش از فاز ۸) به localStorage برمی‌گردیم.
 */
interface SecureKeyPlugin {
  get(): Promise<{ value: string }>;
  set(options: { value: string }): Promise<void>;
  remove(): Promise<void>;
  isAvailable(): Promise<{ available: boolean }>;
}

const SecureKey = registerPlugin<SecureKeyPlugin>('SecureKey');

const LS_KEY = 'subman_key';

/** همه‌ی فراخوانی‌ها با catch امن؛ اگر پلاگین نبود، مسیر localStorage */
export async function secureAvailable(): Promise<boolean> {
  try {
    const r = await SecureKey.isAvailable();
    return !!r?.available;
  } catch {
    return false;
  }
}

export async function secureGet(): Promise<string> {
  try {
    const r = await SecureKey.get();
    const v = typeof r?.value === 'string' ? r.value : '';
    if (v) return v;
    // مهاجرت خودکار کلید از localStorage به Keystore در اولین اجرا پس از نصب پلاگین
    const ls = localStorage.getItem(LS_KEY);
    if (ls) {
      try {
        await SecureKey.set({ value: ls });
        localStorage.removeItem(LS_KEY);
      } catch {
        /* مهاجرت ناموفق: کلید در localStorage می‌ماند و خوانده می‌شود */
      }
      return ls;
    }
    return '';
  } catch {
    return localStorage.getItem(LS_KEY) ?? '';
  }
}

export async function secureSet(v: string): Promise<boolean> {
  try {
    if (v) await SecureKey.set({ value: v });
    else await SecureKey.remove();
    localStorage.removeItem(LS_KEY);
    return true;
  } catch {
    if (v) localStorage.setItem(LS_KEY, v);
    else localStorage.removeItem(LS_KEY);
    return true;
  }
}
