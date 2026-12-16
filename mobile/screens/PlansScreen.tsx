import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, Input, NumberInput, Textarea } from '@/components/ui';
import { Sheet } from '../ui/Sheet';
import { useApp } from '@/store/AppContext';
import { deletePlan, listPlans, savePlan, type Plan } from '@/lib/db';
import { costFor } from '@/lib/pricing';
import { num, toman } from '@/lib/format';
import { Screen } from '../ui/Screen';

interface Draft {
  id?: number;
  name: string;
  gig: number | null;
  day: number | null;
  price: number | null;
  note: string;
}
const EMPTY: Draft = { name: '', gig: null, day: 30, price: null, note: '' };

/** پلن‌های محلی فروش: ساخت/ویرایش/حذف با اعتبارسنجی بر اساس me */
export default function PlansScreen() {
  const { version, me, pricing, toast, confirm, ready } = useApp();
  const plans = useMemo(() => listPlans(), [version, ready]);
  const [draft, setDraft] = useState<Draft | null>(null);

  const error = (() => {
    if (!draft) return null;
    if (!draft.name.trim()) return 'نام پلن را وارد کنید.';
    if (draft.gig == null || draft.gig < 0) return 'حجم را وارد کنید (۰ = نامحدود).';
    if (draft.gig === 0 && me && !me.limits.unlimited_enabled) return 'اشتراک نامحدود در این ربات فعال نیست؛ حجم باید بیشتر از صفر باشد.';
    if (draft.gig > 0 && me && draft.gig < me.limits.min_gig) return `حداقل حجم ${num(me.limits.min_gig, 2)} گیگ است.`;
    if (!draft.day || draft.day < 1) return 'مدت را به روز وارد کنید.';
    if (me && draft.day > me.limits.max_day) return `حداکثر مدت ${num(me.limits.max_day)} روز است.`;
    if (draft.price == null) return 'قیمت فروش پیشنهادی را وارد کنید.';
    return null;
  })();

  const save = () => {
    if (!draft || error) return;
    savePlan({ id: draft.id, name: draft.name.trim(), gig: draft.gig!, day: draft.day!, price: draft.price!, note: draft.note.trim() });
    toast('success', draft.id ? 'پلن ویرایش شد (اشتراک‌های قبلی تغییری نکردند).' : 'پلن اضافه شد.');
    setDraft(null);
  };

  const remove = async (p: Plan) => {
    const ok = await confirm({
      title: 'حذف پلن',
      danger: true,
      confirmText: 'حذف پلن',
      body: `پلن «${p.name}» حذف شود؟ اشتراک‌های ساخته‌شده با این پلن تغییری نمی‌کنند و نام پلن روی آن‌ها می‌ماند.`,
    });
    if (ok) {
      deletePlan(p.id);
      toast('info', 'پلن حذف شد.');
    }
  };

  return (
    <Screen
      title="پلن‌ها"
      subtitle="قالب‌های محلی فروش · به API ارسال نمی‌شوند"
      actions={
        <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => setDraft(EMPTY)}>
          پلن جدید
        </Button>
      }
    >
      {plans.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Layers className="size-8" />}
            title="هنوز پلنی ندارید"
            hint="برای ساخت اشتراک پولی انتخاب یک پلن الزامی است. اولین پلن را بسازید."
            action={
              <Button variant="primary" onClick={() => setDraft(EMPTY)}>
                ساخت پلن
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {plans.map((p) => {
            const c = p.gig > 0 || pricing.prices.unlimited_per_day > 0 ? costFor(pricing, p.gig, p.day) : null;
            return (
              <Card key={p.id} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 truncate text-[13px] font-bold text-slate-900">{p.name}</h3>
                  <div className="flex shrink-0 gap-1">
                    <button
                      className="tap-44 grid size-9 place-items-center rounded-lg text-slate-400 active:bg-slate-100"
                      onClick={() => setDraft({ id: p.id, name: p.name, gig: p.gig, day: p.day, price: p.price, note: p.note })}
                      aria-label="ویرایش پلن"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button className="tap-44 grid size-9 place-items-center rounded-lg text-slate-400 active:bg-rose-50 active:text-rose-600" onClick={() => void remove(p)} aria-label="حذف پلن">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="blue">{p.gig === 0 ? 'نامحدود' : `${num(p.gig, 2)} گیگ`}</Badge>
                  <Badge tone="violet">{num(p.day)} روز</Badge>
                </div>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <div>
                    <div className="text-lg font-extrabold tabular-nums text-slate-900">{toman(p.price)}</div>
                    <div className="text-[10px] text-slate-500">قیمت فروش پیشنهادی</div>
                  </div>
                  {c != null && (
                    <div className="text-end text-[10px] text-slate-500">
                      <div>هزینه ساخت: <b className="text-slate-700">{toman(c)}</b></div>
                      <div>سود: <b className={p.price - c < 0 ? 'text-rose-600' : 'text-emerald-600'}>{toman(p.price - c)}</b></div>
                    </div>
                  )}
                </div>
                {p.note && <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] leading-5 text-slate-600">{p.note}</p>}
              </Card>
            );
          })}
        </div>
      )}

      <Sheet
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'ویرایش پلن' : 'پلن جدید'}
        footer={
          <div className="flex gap-2">
            <Button onClick={() => setDraft(null)} className="flex-1">
              انصراف
            </Button>
            <Button variant="primary" disabled={!!error} onClick={save} className="flex-1">
              ذخیره پلن
            </Button>
          </div>
        }
      >
        {draft && (
          <div className="space-y-3">
            <Field label="نام پلن">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="مثلاً: ۲۰ گیگ ماهانه" />
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="حجم (گیگ)" hint={me?.limits.unlimited_enabled ? '۰ = نامحدود' : undefined}>
                <NumberInput value={draft.gig} onChange={(gig) => setDraft({ ...draft, gig })} suffix="گیگ" />
              </Field>
              <Field label="مدت (روز)">
                <NumberInput value={draft.day} onChange={(day) => setDraft({ ...draft, day })} suffix="روز" />
              </Field>
            </div>
            <Field label="قیمت فروش پیشنهادی">
              <NumberInput money value={draft.price} onChange={(price) => setDraft({ ...draft, price })} suffix="تومان" />
            </Field>
            <Field label="توضیحات (اختیاری)">
              <Textarea rows={2} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </Field>
            {error && draft.name && <p className="text-[11px] text-rose-600">{error}</p>}
            {!me && <Alert tone="blue">برای اعتبارسنجی با محدودیت‌های API، اتصال را در تنظیمات برقرار کنید.</Alert>}
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
