import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider, useApp } from '@/store/AppContext';
import { Alert, Spinner } from '@/components/ui';
import { TopBar, type ConnState } from './ui/TopBar';
import { TabBar } from './ui/TabBar';
import { Fab } from './ui/Fab';
import { initNativeApp, setBaseBackHandler } from './native/app';
import { setPersistErrorHandler } from './native/bridge';
import DashboardScreen from './screens/DashboardScreen';
import SubscriptionsScreen from './screens/SubscriptionsScreen';
import ServiceDetailScreen from './screens/ServiceDetailScreen';
import CreateSubscriptionScreen from './screens/CreateSubscriptionScreen';
import PlansScreen from './screens/PlansScreen';
import SettingsScreen from './screens/SettingsScreen';

const TITLE: Record<string, string> = {
  dashboard: 'داشبورد',
  subs: 'اشتراک‌ها',
  plans: 'پلن‌ها',
  settings: 'تنظیمات',
};

function MobileShell() {
  const { ready, bootError, page, go, me, configured, meError, detailUser, openService, createOpen, setCreateOpen, toast } = useApp();

  // دکمه Back اندروید: ابتدا شیت/جزئیات (pushBackHandler)، سپس بازگشت به داشبورد
  useEffect(() => {
    if (createOpen) {
      setBaseBackHandler(() => {
        setCreateOpen(false);
        return true;
      });
    } else if (detailUser) {
      setBaseBackHandler(() => {
        openService(null);
        return true;
      });
    } else if (page !== 'dashboard') {
      setBaseBackHandler(() => {
        go('dashboard');
        return true;
      });
    } else {
      setBaseBackHandler(() => false);
    }
    return () => setBaseBackHandler(null);
  }, [page, detailUser, createOpen, go, openService, setCreateOpen]);

  useEffect(() => {
    setPersistErrorHandler((m) => toast('error', m));
    return () => setPersistErrorHandler(null);
  }, [toast]);

  const state: ConnState = !configured ? 'off' : meError ? 'error' : me ? 'ok' : 'connecting';

  if (bootError) {
    return (
      <div className="grid min-h-[100dvh] place-items-center p-6">
        <Alert tone="red">خطا در بارگذاری پایگاه داده: {bootError}</Alert>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f3f5fa]">
      <TopBar title={TITLE[page] ?? 'مدیریت اشتراک'} balance={me?.balance ?? null} state={state} />
      <main className="min-h-0 flex-1 px-3 pb-28 pt-4">
        {!ready ? (
          <div className="grid h-64 place-items-center">
            <div className="flex flex-col items-center gap-3 text-slate-500">
              <Spinner className="size-7" />
              <span className="text-sm">در حال بارگذاری…</span>
            </div>
          </div>
        ) : page === 'dashboard' ? (
          <DashboardScreen />
        ) : page === 'subs' ? (
          <SubscriptionsScreen />
        ) : page === 'plans' ? (
          <PlansScreen />
        ) : page === 'settings' ? (
          <SettingsScreen />
        ) : (
          <div className="grid h-64 place-items-center text-sm text-slate-500">در حال ساخت…</div>
        )}
      </main>

      {(page === 'dashboard' || page === 'subs') && ready && <Fab onClick={() => setCreateOpen(true)} />}
      <TabBar page={page} onGo={go} />
      {detailUser && <ServiceDetailScreen key={detailUser} username={detailUser} onClose={() => openService(null)} />}
      {createOpen && <CreateSubscriptionScreen onClose={() => setCreateOpen(false)} />}
    </div>
  );
}

export function start() {
  void initNativeApp();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppProvider>
        <MobileShell />
      </AppProvider>
    </StrictMode>,
  );
}
