import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { getFreshAuthToken } from "../../../lib/store/useStore";
import {
  adminCreateExpenseApi,
  adminDeleteExpenseApi,
  adminListExpensesApi,
  adminUpdateExpenseApi,
} from "../../../lib/api-client";
import {
  EXPENSE_CATEGORIES,
  fmtUsd,
  getExpenseCategory,
  type ExpenseCategory,
} from "../../../lib/starlight";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { toast } from "../../../hooks/use-toast";
import { cairoToday, type DateRange, type FinanceAccount } from "./shared";
import { downloadCsv } from "./csv";
import { AdminPagination, usePagination } from "../AdminPagination";

type Expense = {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount_usd: number;
  expense_date: string;
  account_id: string | null;
  notes: string | null;
};

type FormState = {
  id: string | null;
  title: string;
  category: ExpenseCategory;
  amount_usd: string;
  expense_date: string;
  account_id: string;
  notes: string;
};

const emptyForm = (): FormState => ({
  id: null,
  title: "",
  category: "other",
  amount_usd: "",
  expense_date: cairoToday(),
  account_id: "",
  notes: "",
});

export function ExpensesTab({
  range,
  accounts,
  onChanged,
}: {
  range: DateRange;
  accounts: FinanceAccount[];
  onChanged: () => void;
}) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const load = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminListExpensesApi(token, range);
      if (res?.error) throw new Error(res.error);
      setExpenses(Array.isArray(res?.expenses) ? res.expenses : []);
    } catch (e: any) {
      toast({ title: "تعذر تحميل المصاريف", description: e?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter(
      (e) =>
        (categoryFilter === "all" || e.category === categoryFilter) &&
        (!q || e.title.toLowerCase().includes(q) || (e.notes || "").toLowerCase().includes(q)),
    );
  }, [expenses, search, categoryFilter]);

  const pag = usePagination(filtered, 10);

  const summary = useMemo(() => {
    const byCategory = new Map<string, number>();
    let total = 0;
    for (const e of expenses) {
      const amt = Number(e.amount_usd) || 0;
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
    return { total, breakdown };
  }, [expenses]);

  const filteredTotal = useMemo(
    () => filtered.reduce((s, e) => s + (Number(e.amount_usd) || 0), 0),
    [filtered],
  );

  const save = async () => {
    if (!form) return;
    const amount = Number(form.amount_usd);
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
        amount_usd: amount,
        expense_date: form.expense_date,
        account_id: form.account_id || null,
        notes: form.notes.trim(),
      };
      const res = form.id
        ? await adminUpdateExpenseApi(token, { id: form.id, ...payload })
        : await adminCreateExpenseApi(token, payload);
      if (!res?.success) throw new Error(res?.error || "فشل الحفظ");
      toast({ title: form.id ? "تم تعديل المصروف" : "تمت إضافة المصروف ✅" });
      setForm(null);
      await load();
      onChanged();
    } catch (e: any) {
      toast({ title: "فشل الحفظ", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (exp: Expense) => {
    if (!window.confirm(`حذف المصروف "${exp.title}" بقيمة ${fmtUsd(Number(exp.amount_usd))}؟`))
      return;
    const token = await getFreshAuthToken();
    if (!token) return;
    const res = await adminDeleteExpenseApi(token, exp.id);
    if (!res?.success) {
      toast({ title: "فشل الحذف", description: res?.error, variant: "destructive" });
      return;
    }
    setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
    onChanged();
  };

  const exportCsv = () =>
    downloadCsv(
      `expenses-${range.from}_${range.to}.csv`,
      ["التاريخ", "الوصف", "التصنيف", "المبلغ (USD)", "اتدفع من", "ملاحظات"],
      filtered.map((e) => [
        e.expense_date,
        e.title,
        getExpenseCategory(e.category).label,
        Number(e.amount_usd).toFixed(2),
        e.account_id ? accountName.get(e.account_id) : "",
        e.notes,
      ]),
    );

  const maxCat = summary.breakdown[0]?.amount || 1;
  const activeAccounts = accounts.filter((a) => a.is_active || a.id === form?.account_id);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-slate-400">
          المصاريف التشغيلية بس (مرتبات، إعلانات، اشتراكات...). شحن رصيد فازر بيتسجل في التحويلات
          لأن تكلفته محسوبة في الطلبات.
        </p>
        <Button
          size="sm"
          className="bg-rose-600 hover:bg-rose-500 text-white font-bold shrink-0"
          onClick={() => setForm(emptyForm())}
        >
          <Plus className="w-4 h-4" /> مصروف جديد
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[14rem_1fr] gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400">إجمالي مصاريف الفترة</div>
          <div className="text-2xl font-extrabold text-foreground font-mono mt-1">
            {fmtUsd(summary.total)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{expenses.length} عملية</div>
        </div>
        {summary.breakdown.length > 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-1.5">
            <div className="text-xs font-bold text-slate-200">حسب التصنيف</div>
            {summary.breakdown.map((b) => (
              <div
                key={b.category}
                className="grid grid-cols-[7rem_1fr_auto] items-center gap-2 text-[11px] rounded-md px-1 py-0.5 hover:bg-slate-800/40"
                title={`${b.label}: ${fmtUsd(b.amount)} (${((b.amount / summary.total) * 100).toFixed(1)}%)`}
              >
                <span className="text-slate-300 truncate">{b.label}</span>
                <div className="h-2.5 rounded-full bg-slate-800/60 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-400"
                    style={{ width: `${Math.max(2, (b.amount / maxCat) * 100)}%` }}
                  />
                </div>
                <span className="text-slate-200 font-mono w-24 text-left">{fmtUsd(b.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {form && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/10 p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">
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
                placeholder="مثال: إعلان فيسبوك"
                maxLength={200}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">المبلغ (USD) *</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                dir="ltr"
                value={form.amount_usd}
                onChange={(e) => setForm({ ...form, amount_usd: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">التصنيف</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-300">اتدفع من حساب</label>
              <select
                value={form.account_id}
                onChange={(e) => setForm({ ...form, account_id: e.target.value })}
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                <option value="">— بدون —</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-300">التاريخ</label>
              <Input
                type="date"
                value={form.expense_date}
                max={cairoToday()}
                onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground [color-scheme:dark]"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="text-[11px] text-slate-300">ملاحظات</label>
              <Input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                maxLength={1000}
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
              className="bg-rose-600 hover:bg-rose-500 text-white font-bold"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} حفظ
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في الوصف أو الملاحظات..."
            className="pr-8 bg-slate-900 border-slate-700 text-foreground text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-foreground"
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

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-xs text-right">
          <thead className="bg-slate-900/80 text-slate-400">
            <tr>
              <th className="p-2.5 font-semibold">التاريخ</th>
              <th className="p-2.5 font-semibold">الوصف</th>
              <th className="p-2.5 font-semibold">التصنيف</th>
              <th className="p-2.5 font-semibold">اتدفع من</th>
              <th className="p-2.5 font-semibold text-left">المبلغ</th>
              <th className="p-2.5 w-20"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {pag.paginatedItems.map((e) => (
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
                <td className="p-2.5 text-slate-400">
                  {(e.account_id && accountName.get(e.account_id)) || "—"}
                </td>
                <td className="p-2.5 font-mono font-bold text-foreground text-left whitespace-nowrap">
                  {fmtUsd(Number(e.amount_usd))}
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
                          amount_usd: String(e.amount_usd),
                          expense_date: e.expense_date,
                          account_id: e.account_id || "",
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
                <td className="p-2.5 font-mono font-extrabold text-foreground text-left whitespace-nowrap">
                  {fmtUsd(filteredTotal)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <AdminPagination
        page={pag.page}
        totalPages={pag.totalPages}
        totalItems={pag.totalItems}
        startIndex={pag.startIndex}
        endIndex={pag.endIndex}
        pageSize={pag.pageSize}
        onPageChange={pag.setPage}
        onPageSizeChange={pag.setPageSize}
      />
    </div>
  );
}
