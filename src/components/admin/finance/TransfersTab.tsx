import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { getFreshAuthToken } from "../../../lib/store/useStore";
import {
  adminCreateTransferApi,
  adminDeleteTransferApi,
  adminListTransfersApi,
} from "../../../lib/api-client";
import { TRANSFER_KINDS, fmtUsd, getTransferKind, type TransferKind } from "../../../lib/starlight";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { toast } from "../../../hooks/use-toast";
import { cairoToday, type DateRange, type FinanceAccount } from "./shared";
import { downloadCsv } from "./csv";
import { AdminPagination, usePagination } from "../AdminPagination";

type Transfer = {
  id: string;
  kind: TransferKind;
  amount_usd: number;
  account_id: string | null;
  to_account_id: string | null;
  merchant_id: string | null;
  merchant_email: string | null;
  occurred_on: string;
  note: string | null;
};

type FormState = {
  kind: TransferKind;
  amount_usd: string;
  account_id: string;
  to_account_id: string;
  occurred_on: string;
  note: string;
};

const MANUAL_KINDS = TRANSFER_KINDS.filter((k) => k.manual);

export function TransfersTab({
  range,
  accounts,
  onChanged,
}: {
  range: DateRange;
  accounts: FinanceAccount[];
  onChanged: () => void;
}) {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [kindFilter, setKindFilter] = useState("all");

  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const activeAccounts = accounts.filter((a) => a.is_active);

  const load = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminListTransfersApi(token, range);
      if (res?.error) throw new Error(res.error);
      setTransfers(Array.isArray(res?.transfers) ? res.transfers : []);
    } catch (e: any) {
      toast({ title: "تعذر تحميل التحويلات", description: e?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => transfers.filter((t) => kindFilter === "all" || t.kind === kindFilter),
    [transfers, kindFilter],
  );

  const pag = usePagination(filtered, 10);

  const totals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const t of transfers) {
      const dir = getTransferKind(t.kind).direction;
      if (dir > 0) inflow += Number(t.amount_usd);
      else if (dir < 0) outflow += Number(t.amount_usd);
    }
    return { inflow, outflow };
  }, [transfers]);

  const openForm = () => {
    if (activeAccounts.length === 0) {
      toast({ title: "أضف حساب الأول", description: "روح لتبويب الحسابات والخزنة وأضف حساباتك" });
      return;
    }
    setForm({
      kind: "fazer_topup",
      amount_usd: "",
      account_id: activeAccounts[0]!.id,
      to_account_id: "",
      occurred_on: cairoToday(),
      note: "",
    });
  };

  const save = async () => {
    if (!form) return;
    const amount = Number(form.amount_usd);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast({ title: "المبلغ غير صحيح", variant: "destructive" });
      return;
    }
    if (
      form.kind === "internal" &&
      (!form.to_account_id || form.to_account_id === form.account_id)
    ) {
      toast({ title: "اختر حساب مختلف تحوّل له", variant: "destructive" });
      return;
    }
    const token = await getFreshAuthToken();
    if (!token) return;
    setSaving(true);
    try {
      const res = await adminCreateTransferApi(token, {
        kind: form.kind,
        amount_usd: amount,
        account_id: form.account_id,
        to_account_id: form.kind === "internal" ? form.to_account_id : null,
        occurred_on: form.occurred_on,
        note: form.note.trim(),
      });
      if (!res?.success) throw new Error(res?.error || "فشل الحفظ");
      toast({ title: "تم تسجيل الحركة ✅" });
      setForm(null);
      await load();
      onChanged();
    } catch (e: any) {
      toast({ title: "فشل الحفظ", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t: Transfer) => {
    const extra =
      t.kind === "merchant_topup" ? "\n(ده هيشيلها من الخزنة بس، رصيد التاجر مش هيتغير)" : "";
    if (
      !window.confirm(
        `حذف حركة ${getTransferKind(t.kind).label} بقيمة ${fmtUsd(Number(t.amount_usd))}؟${extra}`,
      )
    )
      return;
    const token = await getFreshAuthToken();
    if (!token) return;
    const res = await adminDeleteTransferApi(token, t.id);
    if (!res?.success) {
      toast({ title: "فشل الحذف", description: res?.error, variant: "destructive" });
      return;
    }
    setTransfers((prev) => prev.filter((x) => x.id !== t.id));
    onChanged();
  };

  const exportCsv = () =>
    downloadCsv(
      `transfers-${range.from}_${range.to}.csv`,
      ["التاريخ", "النوع", "المبلغ (USD)", "الحساب", "إلى حساب", "التاجر", "ملاحظات"],
      filtered.map((t) => [
        t.occurred_on,
        getTransferKind(t.kind).label,
        Number(t.amount_usd).toFixed(2),
        t.account_id ? accountName.get(t.account_id) : "",
        t.to_account_id ? accountName.get(t.to_account_id) : "",
        t.merchant_email,
        t.note,
      ]),
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-slate-400">
          شحن رصيد التجار بيتسجل هنا تلقائي لما تختار الحساب في نافذة شحن التاجر. سجّل يدوي شحن فازر
          والسحب والإيداع.
        </p>
        <Button
          size="sm"
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold shrink-0"
          onClick={openForm}
        >
          <Plus className="w-4 h-4" /> حركة جديدة
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" /> وارد
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-foreground font-mono mt-1">
            {fmtUsd(totals.inflow)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" /> صادر
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-foreground font-mono mt-1">
            {fmtUsd(totals.outflow)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-[11px] text-slate-400">الصافي</div>
          <div className="text-lg sm:text-xl font-extrabold text-foreground font-mono mt-1">
            {fmtUsd(totals.inflow - totals.outflow)}
          </div>
        </div>
      </div>

      {form && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">حركة جديدة</h3>
            <button onClick={() => setForm(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div>
              <label className="text-[11px] text-slate-300">نوع الحركة</label>
              <select
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as TransferKind })}
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                {MANUAL_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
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
              <label className="text-[11px] text-slate-300">التاريخ</label>
              <Input
                type="date"
                value={form.occurred_on}
                max={cairoToday()}
                onChange={(e) => setForm({ ...form, occurred_on: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">
                {form.kind === "internal"
                  ? "من حساب"
                  : getTransferKind(form.kind).direction > 0
                    ? "دخلت على حساب"
                    : "اتدفعت من حساب"}
              </label>
              <select
                value={form.account_id}
                onChange={(e) => setForm({ ...form, account_id: e.target.value })}
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            {form.kind === "internal" && (
              <div>
                <label className="text-[11px] text-slate-300">إلى حساب</label>
                <select
                  value={form.to_account_id}
                  onChange={(e) => setForm({ ...form, to_account_id: e.target.value })}
                  className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
                >
                  <option value="">— اختر —</option>
                  {activeAccounts
                    .filter((a) => a.id !== form.account_id)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </div>
            )}
            <div className={form.kind === "internal" ? "" : "lg:col-span-2"}>
              <label className="text-[11px] text-slate-300">ملاحظات</label>
              <Input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                maxLength={500}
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

      <div className="flex gap-2">
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="h-9 flex-1 sm:flex-none rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-foreground"
        >
          <option value="all">كل الأنواع</option>
          {TRANSFER_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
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
              <th className="p-2.5 font-semibold">النوع</th>
              <th className="p-2.5 font-semibold">الحساب</th>
              <th className="p-2.5 font-semibold">التفاصيل</th>
              <th className="p-2.5 font-semibold text-left">المبلغ</th>
              <th className="p-2.5 w-12"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {pag.paginatedItems.map((t) => {
              const kind = getTransferKind(t.kind);
              const Icon =
                kind.direction > 0
                  ? ArrowDownLeft
                  : kind.direction < 0
                    ? ArrowUpRight
                    : ArrowLeftRight;
              const sign = kind.direction > 0 ? "+" : kind.direction < 0 ? "−" : "";
              return (
                <tr key={t.id} className="hover:bg-slate-900/50">
                  <td className="p-2.5 font-mono text-slate-300 whitespace-nowrap">
                    {t.occurred_on}
                  </td>
                  <td className="p-2.5 text-slate-200 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon
                        className={`w-3.5 h-3.5 ${kind.direction > 0 ? "text-emerald-400" : kind.direction < 0 ? "text-rose-400" : "text-sky-400"}`}
                      />
                      {kind.label}
                    </span>
                  </td>
                  <td className="p-2.5 text-slate-300 whitespace-nowrap">
                    {(t.account_id && accountName.get(t.account_id)) || "—"}
                    {t.to_account_id && (
                      <span className="text-slate-500">
                        {" "}
                        ← {accountName.get(t.to_account_id) || "—"}
                      </span>
                    )}
                  </td>
                  <td className="p-2.5 text-slate-400">
                    {t.merchant_email && (
                      <div dir="ltr" className="text-right">
                        {t.merchant_email}
                      </div>
                    )}
                    {t.note && <div className="text-[11px]">{t.note}</div>}
                  </td>
                  <td className="p-2.5 font-mono font-bold text-foreground text-left whitespace-nowrap">
                    {sign}
                    {fmtUsd(Number(t.amount_usd))}
                  </td>
                  <td className="p-2.5">
                    <button
                      title="حذف"
                      onClick={() => void remove(t)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-500">
                  {loading ? "جاري التحميل..." : "لا توجد حركات في هذه الفترة."}
                </td>
              </tr>
            )}
          </tbody>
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
