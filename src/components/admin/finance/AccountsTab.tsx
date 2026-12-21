import { useState } from "react";
import { Landmark, Loader2, Pencil, Plus, Power, Trash2, X } from "lucide-react";
import { getFreshAuthToken } from "../../../lib/store/useStore";
import {
  adminCreateFinanceAccountApi,
  adminDeleteFinanceAccountApi,
  adminUpdateFinanceAccountApi,
} from "../../../lib/api-client";
import {
  ACCOUNT_KINDS,
  fmtUsd,
  getAccountKindLabel,
  type AccountKind,
} from "../../../lib/starlight";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { toast } from "../../../hooks/use-toast";
import type { FinanceAccount } from "./shared";

type FormState = {
  id: string | null;
  name: string;
  kind: AccountKind;
  opening_balance_usd: string;
};

export function AccountsTab({
  accounts,
  onChanged,
}: {
  accounts: FinanceAccount[];
  onChanged: () => void;
}) {
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);

  const total = accounts.filter((a) => a.is_active).reduce((s, a) => s + a.balance_usd, 0);

  const save = async () => {
    if (!form) return;
    if (!form.name.trim()) {
      toast({ title: "اكتب اسم الحساب", variant: "destructive" });
      return;
    }
    const opening = Number(form.opening_balance_usd || 0);
    if (!Number.isFinite(opening)) {
      toast({ title: "الرصيد الافتتاحي غير صحيح", variant: "destructive" });
      return;
    }
    const token = await getFreshAuthToken();
    if (!token) return;
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), kind: form.kind, opening_balance_usd: opening };
      const res = form.id
        ? await adminUpdateFinanceAccountApi(token, { id: form.id, ...payload })
        : await adminCreateFinanceAccountApi(token, payload);
      if (!res?.success) throw new Error(res?.error || "فشل الحفظ");
      setForm(null);
      onChanged();
    } catch (e: any) {
      toast({ title: "فشل الحفظ", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (a: FinanceAccount) => {
    const token = await getFreshAuthToken();
    if (!token) return;
    const res = await adminUpdateFinanceAccountApi(token, { id: a.id, is_active: !a.is_active });
    if (!res?.success)
      toast({ title: "فشل التحديث", description: res?.error, variant: "destructive" });
    onChanged();
  };

  const remove = async (a: FinanceAccount) => {
    if (!window.confirm(`حذف الحساب "${a.name}"؟`)) return;
    const token = await getFreshAuthToken();
    if (!token) return;
    const res = await adminDeleteFinanceAccountApi(token, a.id);
    if (!res?.success) {
      toast({ title: "ما ينفعش يتحذف", description: res?.error, variant: "destructive" });
      return;
    }
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 px-4 py-3">
          <div className="text-[11px] text-slate-400">إجمالي الخزنة (الحسابات الشغالة)</div>
          <div className="text-2xl font-extrabold text-foreground font-mono">{fmtUsd(total)}</div>
        </div>
        <Button
          size="sm"
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold self-start sm:self-auto"
          onClick={() =>
            setForm({ id: null, name: "", kind: "vodafone_cash", opening_balance_usd: "0" })
          }
        >
          <Plus className="w-4 h-4" /> حساب جديد
        </Button>
      </div>

      {form && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">{form.id ? "تعديل حساب" : "حساب جديد"}</h3>
            <button onClick={() => setForm(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="text-[11px] text-slate-300">اسم الحساب *</label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="فودافون كاش 010..."
                maxLength={80}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">النوع</label>
              <select
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as AccountKind })}
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                {ACCOUNT_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-300">الرصيد الحالي وقت الإضافة (USD)</label>
              <Input
                type="number"
                step="0.01"
                dir="ltr"
                value={form.opening_balance_usd}
                onChange={(e) => setForm({ ...form, opening_balance_usd: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              size="sm"
              className="border-slate-700 bg-slate-900 text-slate-200"
              onClick={() => setForm(null)}
            >
              إلغاء
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} حفظ
            </Button>
          </div>
        </div>
      )}

      {accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-xs text-slate-500">
          <Landmark className="w-8 h-8 mx-auto mb-2 text-slate-600" />
          ضيف حساباتك (فودافون كاش، إنستاباي، باينانس، كاش...) عشان تعرف رصيد كل واحد لحظة بلحظة.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {accounts.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-3.5 space-y-2 ${a.is_active ? "border-slate-700 bg-slate-950/40" : "border-slate-800 bg-slate-950/20 opacity-60"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-foreground truncate">{a.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {getAccountKindLabel(a.kind)}
                    {!a.is_active && " • موقوف"}
                  </div>
                </div>
                <div className="flex gap-0.5 shrink-0">
                  <button
                    title="تعديل"
                    onClick={() =>
                      setForm({
                        id: a.id,
                        name: a.name,
                        kind: a.kind as AccountKind,
                        opening_balance_usd: String(a.opening_balance_usd),
                      })
                    }
                    className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    title={a.is_active ? "إيقاف" : "تفعيل"}
                    onClick={() => void toggle(a)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    title="حذف"
                    onClick={() => void remove(a)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-2xl font-extrabold font-mono text-foreground">
                {fmtUsd(a.balance_usd)}
              </div>
              <div className="grid grid-cols-3 gap-1 text-[10px] text-slate-400">
                <div>
                  افتتاحي
                  <div className="font-mono text-slate-200">
                    {fmtUsd(Number(a.opening_balance_usd))}
                  </div>
                </div>
                <div>
                  وارد
                  <div className="font-mono text-slate-200">+{fmtUsd(a.inflow_usd)}</div>
                </div>
                <div>
                  صادر
                  <div className="font-mono text-slate-200">−{fmtUsd(a.outflow_usd)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
