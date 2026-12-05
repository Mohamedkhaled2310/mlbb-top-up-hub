import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { getFreshAuthToken } from "../../lib/store/useStore";
import {
  adminCreateExpenseApi,
  adminDeleteExpenseApi,
  adminListExpensesApi,
  adminUpdateExpenseApi,
} from "../../lib/api-client";
import { EXPENSE_CATEGORIES, getExpenseCategory, type ExpenseCategory } from "../../lib/starlight";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { toast } from "../../hooks/use-toast";

type Expense = {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount_egp: number;
  expense_date: string;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
};

type FormState = {
  id: string | null;
  title: string;
  category: ExpenseCategory;
  amount_egp: string;
  expense_date: string;
  payment_method: string;
  notes: string;
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const currentMonth = () => todayIso().slice(0, 7);

function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const last = new Date(y, m, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

const emptyForm = (): FormState => ({
  id: null,
  title: "",
  category: "other",
  amount_egp: "",
  expense_date: todayIso(),
  payment_method: "",
  notes: "",
});

const fmt = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ExpensesPanel() {
  const [period, setPeriod] = useState<"month" | "all">("month");
  const [month, setMonth] = useState(currentMonth());
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const load = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminListExpensesApi(token, period === "month" ? monthRange(month) : {});
      if (res?.error) throw new Error(res.error);
      setExpenses(Array.isArray(res?.expenses) ? res.expenses : []);
    } catch (e: any) {
      toast({ title: "تعذر تحميل المصاريف", description: e?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [period, month]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter(
      (e) =>
        (categoryFilter === "all" || e.category === categoryFilter) &&
        (!q ||
          e.title.toLowerCase().includes(q) ||
          (e.notes || "").toLowerCase().includes(q) ||
          (e.payment_method || "").toLowerCase().includes(q)),
    );
  }, [expenses, search, categoryFilter]);

  const summary = useMemo(() => {
    const byCategory = new Map<string, number>();
    let total = 0;
    for (const e of expenses) {
      const amt = Number(e.amount_egp) || 0;
      total += amt;
      byCategory.set(e.category, (byCategory.get(e.category) || 0) + amt);
    }
    const breakdown = Array.from(byCategory.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        label: getExpenseCategory(category).label,
      }))
      .sort((a, b) => b.amount - a.amount);
    let days = 1;
    if (period === "month") {
      const isCurrent = month === currentMonth();
      days = isCurrent ? new Date().getDate() : Number(monthRange(month).to.slice(8));
    } else if (expenses.length > 0) {
      const oldest = new Date(expenses[expenses.length - 1]!.expense_date).getTime();
      days = Math.max(1, Math.ceil((Date.now() - oldest) / 86_400_000) + 1);
    }
    return { total, count: expenses.length, breakdown, perDay: total / days };
  }, [expenses, period, month]);

  const filteredTotal = useMemo(
    () => filtered.reduce((s, e) => s + (Number(e.amount_egp) || 0), 0),
    [filtered],
  );

  const save = async () => {
    if (!form) return;
    const amount = Number(form.amount_egp);
    if (!form.title.trim()) {
      toast({ title: "اكتب وصف المصروف", variant: "destructive" });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast({ title: "المبلغ غير صحيح", variant: "destructive" });
      return;
    }
    const token = await getFreshAuthToken();
    if (!token) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        amount_egp: amount,
        expense_date: form.expense_date,
        payment_method: form.payment_method.trim(),
        notes: form.notes.trim(),
      };
      const res = form.id
        ? await adminUpdateExpenseApi(token, { id: form.id, ...payload })
        : await adminCreateExpenseApi(token, payload);
      if (!res?.success) throw new Error(res?.error || "فشل الحفظ");
      toast({ title: form.id ? "تم تعديل المصروف" : "تمت إضافة المصروف ✅" });
      setForm(null);
      await load();
    } catch (e: any) {
      toast({ title: "فشل الحفظ", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (exp: Expense) => {
    if (!window.confirm(`حذف المصروف "${exp.title}" بقيمة ${fmt(Number(exp.amount_egp))} ج.م؟`))
      return;
    const token = await getFreshAuthToken();
    if (!token) return;
    const res = await adminDeleteExpenseApi(token, exp.id);
    if (!res?.success) {
      toast({ title: "فشل الحذف", description: res?.error, variant: "destructive" });
      return;
    }
    setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
    toast({ title: "تم حذف المصروف" });
  };

  const exportCsv = () => {
    const header = ["التاريخ", "الوصف", "التصنيف", "المبلغ (ج.م)", "طريقة الدفع", "ملاحظات"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filtered.map((e) =>
      [
        e.expense_date,
        e.title,
        getExpenseCategory(e.category).label,
        Number(e.amount_egp).toFixed(2),
        e.payment_method,
        e.notes,
      ]
        .map(esc)
        .join(","),
    );
    const blob = new Blob(["﻿" + [header.map(esc).join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `expenses-${period === "month" ? month : "all"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const maxCat = summary.breakdown[0]?.amount || 1;

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0a0f20] p-3.5 sm:p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold flex items-center gap-2 text-base sm:text-lg text-white">
            <Receipt className="w-5 h-5 text-rose-400" /> تتبع المصاريف
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            سجّل كل مصروف بالجنيه المصري وتابع إجمالي الشهر وتوزيعه على التصنيفات
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-700 overflow-hidden text-xs">
            <button
              onClick={() => setPeriod("month")}
              className={`px-3 py-1.5 ${period === "month" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"}`}
            >
              شهر
            </button>
            <button
              onClick={() => setPeriod("all")}
              className={`px-3 py-1.5 ${period === "all" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"}`}
            >
              الكل
            </button>
          </div>
          {period === "month" && (
            <input
              type="month"
              value={month}
              max={currentMonth()}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white [color-scheme:dark]"
            />
          )}
          <Button
            size="sm"
            variant="outline"
            className="border-slate-700 bg-slate-900 text-slate-200"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            size="sm"
            className="bg-rose-600 hover:bg-rose-500 text-white font-bold"
            onClick={() => setForm(emptyForm())}
          >
            <Plus className="w-4 h-4" /> مصروف جديد
          </Button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400">إجمالي المصاريف</div>
          <div className="text-lg sm:text-2xl font-extrabold text-white font-mono mt-1">
            {fmt(summary.total)} <span className="text-xs font-sans text-slate-400">ج.م</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400">عدد العمليات</div>
          <div className="text-lg sm:text-2xl font-extrabold text-white font-mono mt-1">
            {summary.count}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400">متوسط يومي</div>
          <div className="text-lg sm:text-2xl font-extrabold text-white font-mono mt-1">
            {fmt(summary.perDay)} <span className="text-xs font-sans text-slate-400">ج.م</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400">أكبر بند</div>
          <div className="text-sm sm:text-base font-extrabold text-white mt-1.5 truncate">
            {summary.breakdown[0]?.label ?? "—"}
          </div>
          {summary.breakdown[0] && (
            <div className="text-[11px] text-slate-400 font-mono">
              {fmt(summary.breakdown[0].amount)} ج.م
            </div>
          )}
        </div>
      </div>

      {/* Category breakdown: one series (amount per category) -> single hue, sorted, direct labels */}
      {summary.breakdown.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-2">
          <div className="text-xs font-bold text-slate-200">المصاريف حسب التصنيف</div>
          {summary.breakdown.map((b) => (
            <div
              key={b.category}
              className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 text-[11px] rounded-md px-1 py-0.5 hover:bg-slate-800/40"
              title={`${b.label}: ${fmt(b.amount)} ج.م (${((b.amount / summary.total) * 100).toFixed(1)}%)`}
            >
              <span className="text-slate-300 truncate">{b.label}</span>
              <div className="h-2.5 rounded-full bg-slate-800/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-rose-400"
                  style={{ width: `${Math.max(2, (b.amount / maxCat) * 100)}%` }}
                />
              </div>
              <span className="text-slate-200 font-mono w-28 text-left">
                {fmt(b.amount)}{" "}
                <span className="text-slate-500">
                  ({((b.amount / summary.total) * 100).toFixed(0)}%)
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Add / edit form */}
      {form && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/10 p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {form.id ? "تعديل مصروف" : "إضافة مصروف جديد"}
            </h3>
            <button onClick={() => setForm(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div className="lg:col-span-2">
              <label className="text-[11px] text-slate-300">الوصف *</label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="مثال: شحن رصيد فازر 500$"
                maxLength={200}
                className="mt-1 bg-slate-900 border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">المبلغ (ج.م) *</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                dir="ltr"
                value={form.amount_egp}
                onChange={(e) => setForm({ ...form, amount_egp: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">التصنيف</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-300">التاريخ</label>
              <Input
                type="date"
                value={form.expense_date}
                max={todayIso()}
                onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-white [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">طريقة الدفع</label>
              <Input
                value={form.payment_method}
                onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                placeholder="فودافون كاش / باينانس / كاش"
                maxLength={80}
                className="mt-1 bg-slate-900 border-slate-700 text-white"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="text-[11px] text-slate-300">ملاحظات</label>
              <Input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                maxLength={1000}
                className="mt-1 bg-slate-900 border-slate-700 text-white"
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
              className="bg-rose-600 hover:bg-rose-500 text-white font-bold"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} حفظ
            </Button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في الوصف أو الملاحظات..."
            className="pr-8 bg-slate-900 border-slate-700 text-white text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-white"
        >
          <option value="all">كل التصنيفات</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="outline"
          className="border-slate-700 bg-slate-900 text-slate-200"
          onClick={exportCsv}
          disabled={filtered.length === 0}
        >
          <Download className="w-3.5 h-3.5" /> CSV
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-xs text-right">
          <thead className="bg-slate-900/80 text-slate-400">
            <tr>
              <th className="p-2.5 font-semibold">التاريخ</th>
              <th className="p-2.5 font-semibold">الوصف</th>
              <th className="p-2.5 font-semibold">التصنيف</th>
              <th className="p-2.5 font-semibold">طريقة الدفع</th>
              <th className="p-2.5 font-semibold text-left">المبلغ</th>
              <th className="p-2.5 w-20"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filtered.map((e) => (
              <tr key={e.id} className="hover:bg-slate-900/50">
                <td className="p-2.5 font-mono text-slate-300 whitespace-nowrap">
                  {e.expense_date}
                </td>
                <td className="p-2.5 text-slate-100">
                  <div className="font-semibold">{e.title}</div>
                  {e.notes && <div className="text-[10px] text-slate-500 mt-0.5">{e.notes}</div>}
                </td>
                <td className="p-2.5 text-slate-300 whitespace-nowrap">
                  {getExpenseCategory(e.category).label}
                </td>
                <td className="p-2.5 text-slate-400">{e.payment_method || "—"}</td>
                <td className="p-2.5 font-mono font-bold text-white text-left whitespace-nowrap">
                  {fmt(Number(e.amount_egp))} ج.م
                </td>
                <td className="p-2.5">
                  <div className="flex gap-1 justify-end">
                    <button
                      title="تعديل"
                      onClick={() =>
                        setForm({
                          id: e.id,
                          title: e.title,
                          category: e.category,
                          amount_egp: String(e.amount_egp),
                          expense_date: e.expense_date,
                          payment_method: e.payment_method || "",
                          notes: e.notes || "",
                        })
                      }
                      className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      title="حذف"
                      onClick={() => void remove(e)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-500">
                  {loading ? "جاري التحميل..." : "لا توجد مصاريف في هذه الفترة."}
                </td>
              </tr>
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot className="bg-slate-900/60">
              <tr>
                <td colSpan={4} className="p-2.5 text-slate-400 font-semibold">
                  الإجمالي ({filtered.length})
                </td>
                <td className="p-2.5 font-mono font-extrabold text-white text-left whitespace-nowrap">
                  {fmt(filteredTotal)} ج.م
                </td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
