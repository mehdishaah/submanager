import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Field, Input, Modal, NumberInput, Textarea } from '../components/ui';
import { costFor } from '../lib/pricing';
import { useApp } from '../store/AppContext';
import { deletePlan, listPlans, savePlan, type Plan } from '../lib/db';
import { num, toman } from '../lib/format';

interface Draft { id?: number; name: string; gig: number | null; day: number | null; price: number | null; note: string }
const EMPTY: Draft = { name: '', gig: null, day: 30, price: null, note: '' };

export default function Plans() {
  const { version, me, pricing, toast, confirm } = useApp();
  const plans = useMemo(() => listPlans(), [version]);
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
    const ok = await confirm({ title: 'حذف پلن', danger: true, confirmText: 'حذف پلن', body: <>پلن «{p.name}» حذف شود؟ اشتراک‌های ساخته‌شده با این پلن تغییری نمی‌کنند و نام پلن روی آن‌ها می‌ماند.</> });
    if (ok) {
      deletePlan(p.id);
      toast('info', 'پلن حذف شد.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">پلن‌ها</h1>
          <p className="mt-1 text-sm text-slate-500">قالب‌های محلی فروش برای ساخت سریع‌تر اشتراک · به API ارسال نمی‌شوند</p>
        </div>
        <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setDraft(EMPTY)}>پلن جدید</Button>
      </div>

      {plans.length === 0 ? (
        <Card><EmptyState icon={<Layers className="size-8" />} title="هنوز پلنی ندارید" hint="برای ساخت اشتراک پولی انتخاب یک پلن الزامی است. اولین پلن را بسازید؛ بعداً هنگام ساخت می‌توانید حجم و مدت را برای همان اشتراک تغییر دهید." action={<Button variant="primary" onClick={() => setDraft(EMPTY)}>ساخت پلن</Button>} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => (
            <Card key={p.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                <div className="flex gap-1">
                  <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600" onClick={() => setDraft({ id: p.id, name: p.name, gig: p.gig, day: p.day, price: p.price, note: p.note })} aria-label="ویرایش"><Pencil className="size-4" /></button>
                  <button className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => remove(p)} aria-label="حذف"><Trash2 className="size-4" /></button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="blue">{p.gig === 0 ? 'نامحدود' : `${num(p.gig, 2)} گیگ`}</Badge>
                <Badge tone="violet">{num(p.day)} روز</Badge>
              </div>
              <div className="mt-4 text-2xl font-extrabold tabular-nums text-slate-900">{toman(p.price)}</div>
              <div className="mt-1 text-xs text-slate-500">قیمت فروش پیشنهادی</div>
              {(p.gig > 0 || pricing.prices.unlimited_per_day > 0) && (() => {
                const c = costFor(pricing, p.gig, p.day);
                return <div className="mt-2 text-xs text-slate-500">هزینه ساخت: <b className="text-slate-700">{toman(c)}</b> · سود: <b className={p.price - c < 0 ? 'text-rose-600' : 'text-emerald-600'}>{toman(p.price - c)}</b></div>;
              })()}
              {p.note && <p className="mt-3 border-t border-slate-100 pt-3 text-sm leading-6 text-slate-600">{p.note}</p>}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!draft} onClose={() => setDraft(null)} size="md"
        title={draft?.id ? 'ویرایش پلن' : 'پلن جدید'}
        footer={<><Button onClick={() => setDraft(null)}>انصراف</Button><Button variant="primary" disabled={!!error} onClick={save}>ذخیره پلن</Button></>}
      >
        {draft && (
          <div className="space-y-4">
            <Field label="نام پلن"><Input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="مثلاً: ۲۰ گیگ ماهانه" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="حجم (گیگ)" hint={me?.limits.unlimited_enabled ? '۰ = نامحدود' : undefined}><NumberInput value={draft.gig} onChange={(gig) => setDraft({ ...draft, gig })} suffix="گیگ" /></Field>
              <Field label="مدت (روز)"><NumberInput value={draft.day} onChange={(day) => setDraft({ ...draft, day })} suffix="روز" /></Field>
            </div>
            <Field label="قیمت فروش پیشنهادی"><NumberInput money value={draft.price} onChange={(price) => setDraft({ ...draft, price })} suffix="تومان" /></Field>
            <Field label="توضیحات (اختیاری)"><Textarea rows={2} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></Field>
            {error && draft.name && <p className="text-xs text-rose-600">{error}</p>}
            {!me && <Alert tone="blue">برای اعتبارسنجی با محدودیت‌های API، اتصال را در تنظیمات برقرار کنید.</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
