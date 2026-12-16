import { App } from '@capacitor/app';
import { flushPersist } from '@/lib/db';

/**
 * چرخه عمر اندروید:
 * - دکمه‌ی Back: ابتدا شیت/صفحه‌های باز، سپس بازگشت به داشبورد، در نهایت خروج
 * - رفتن به پس‌زمینه (pause/appStateChange): flush اجباری پایگاه داده
 */
type Handler = () => boolean;

const stack: Handler[] = [];
let base: Handler | null = null;
let installed = false;

/** ثبت هندلر بازگشت (شیت‌ها هنگام باز شدن ثبت می‌کنند) — خروجی: تابع حذف */
export function pushBackHandler(fn: Handler): () => void {
  stack.push(fn);
  return () => {
    const i = stack.lastIndexOf(fn);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** هندلر پایه‌ی پوسته (بازگشت به داشبورد) */
export function setBaseBackHandler(fn: Handler | null) {
  base = fn;
}

async function handleBack() {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i]()) return;
  }
  if (base?.()) return;
  await flushPersist();
  await App.exitApp();
}

export async function initNativeApp() {
  if (installed) return;
  installed = true;
  try {
    await App.addListener('backButton', () => {
      void handleBack();
    });
    await App.addListener('pause', () => {
      void flushPersist();
    });
    await App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) void flushPersist();
    });
  } catch (e) {
    // در محیط غیربومی (پیش‌نمایش مرورگر) پلاگین App در دسترس نیست
    console.warn('[subman] native app listeners unavailable', e);
  }
}
