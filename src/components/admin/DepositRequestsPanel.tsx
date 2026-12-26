import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, Plus, RefreshCw, Search, Users, Wallet, XCircle } from "lucide-react";
import {
  adminCreditCustomerWalletApi,
  adminGetDepositRequestsApi,
  adminReviewDepositRequestApi,
} from "../../lib/api-client";
import { getFreshAuthToken } from "../../lib/store/useStore";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { toast } from "../../hooks/use-toast";
import { AdminPagination, usePagination } from "./AdminPagination";

const METHOD_LABELS: Record<string, string> = {
  vodafone_cash: "فودافون كاش",
  instapay: "إنستا باي",
  binance: "بينانس",
  orange_cash: "أورانج كاش",
  etisalat_cash: "اتصالات كاش",
  bank_transfer: "تحويل بنكي",
};

interface DepositRequest {
  id: string;
  user_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone?: string | null;
  method: string;
  amount_egp: number;
  reference: string;
  note?: string | null;
  status: "pending" | "approved" | "rejected";
  approved_amount_egp?: number | null;
  admin_note?: string | null;
  created_at: string;
  reviewed_at?: string | null;
}

interface CustomerRow {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  balance_egp: number;
  created_at: string;
}

export function DepositRequestsPanel({
  onPendingCountChange,
}: {
  onPendingCountChange?: (count: number) => void;
}) {
  const [subTab, setSubTab] = useState<"requests" | "customers">("requests");
  const [requests, setRequests] = useState<DepositRequest[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [creditInputs, setCreditInputs] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminGetDepositRequestsApi(token);
      if (res?.ok) {
        setRequests(Array.isArray(res.requests) ? res.requests : []);
        setCustomers(Array.isArray(res.customers) ? res.customers : []);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = setInterval(() => void load(), 20000);
    return () => clearInterval(interval);
  }, [load]);

  const pendingCount = useMemo(() => requests.filter((r) => r.status === "pending").length, [requests]);

  useEffect(() => {
    onPendingCountChange?.(pendingCount);
  }, [pendingCount, onPendingCountChange]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return `${r.id} ${r.customer_name} ${r.customer_email} ${r.customer_phone || ""} ${r.reference} ${r.method}`
        .toLowerCase()
        .includes(q);
    });
  }, [requests, statusFilter, search]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (!q) return true;
      return `${c.full_name} ${c.email} ${c.phone || ""}`.toLowerCase().includes(q);
    });
  }, [customers, search]);

  const reqPag = usePagination(filteredRequests, 10);
  const custPag = usePagination(filteredCustomers, 10);

  const handleReview = async (req: DepositRequest, action: "approve" | "reject") => {
    const token = await getFreshAuthToken();
    if (!token) return;
    const rawAmt = customAmounts[req.id];
    const approvedAmountEgp =
      action === "approve" && rawAmt !== undefined && rawAmt.trim() !== "" ? Number(rawAmt) : req.amount_egp;

    if (action === "approve" && (!Number.isFinite(approvedAmountEgp) || approvedAmountEgp <= 0)) {
      toast({ title: "مبلغ غير صالح", description: "أدخل مبلغاً صحيحاً للإضافة" });
      return;
    }

    setBusyId(req.id);
    try {
      const res = await adminReviewDepositRequestApi(token, {
        requestId: req.id,
        action,
        approvedAmountEgp: action === "approve" ? approvedAmountEgp : undefined,
      });
      if (!res?.ok) {
        toast({ title: "تعذر تنفيذ العملية", description: res?.error || "حاول مرة أخرى" });
        return;
      }
      toast({
        title: action === "approve" ? "تم قبول الطلب وإضافة الرصيد" : "تم رفض الطلب",
        description:
          action === "approve"
            ? `أُضيف ${approvedAmountEgp} ج.م إلى حساب ${req.customer_name}`
            : `تم رفض طلب ${req.customer_name}`,
      });
      await load();
    } catch (e: any) {
      toast({ title: "حدث خطأ", description: e?.message || "تعذر تنفيذ الإجراء" });
    } finally {
      setBusyId(null);
    }
  };

  const handleManualCredit = async (cust: CustomerRow) => {
    const val = Number(creditInputs[cust.id] || 0);
    if (!Number.isFinite(val) || val === 0) {
      toast({ title: "أدخل مبلغاً صحيحاً", description: "مثال: 100 للإضافة أو -50 للخصم" });
      return;
    }
    const token = await getFreshAuthToken();
    if (!token) return;
    setBusyId(cust.id);
    try {
      const res = await adminCreditCustomerWalletApi(token, { userId: cust.id, amountEgp: val });
      if (!res?.ok) {
        toast({ title: "فشل تعديل الرصيد", description: res?.error || "حاول مرة أخرى" });
        return;
      }
      setCreditInputs((prev) => ({ ...prev, [cust.id]: "" }));
      toast({
        title: "تم تحديث رصيد العميل",
        description: `الرصيد الجديد لـ ${cust.full_name}: ${Number(res.newBalanceEgp).toFixed(2)} ج.م`,
      });
      await load();
    } catch (e: any) {
      toast({ title: "حدث خطأ", description: e?.message || "تعذر التحديث" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-foreground flex items-center gap-2">
              <span>طلبات إضافة رصيد الزبائن</span>
              {pendingCount > 0 && (
                <span className="rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[11px] font-mono">
                  {pendingCount} جديد
                </span>
              )}
            </h2>
            <p className="text-xs text-muted-foreground">
              راجع تحويلات فودافون كاش وإنستا باي وبينانس وأضف الرصيد لحساب العميل بضغطة زر.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void load()}
            disabled={loading}
            className="text-xs gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        </div>
      </div>

      {/* Sub-tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSubTab("requests")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              subTab === "requests" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>طلبات الشحن ({requests.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("customers")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              subTab === "customers" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>حسابات العملاء ({customers.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {subTab === "requests" && (
            <div className="flex items-center gap-1 rounded-xl bg-muted p-1 text-[11px]">
              {(
                [
                  ["pending", "قيد المراجعة"],
                  ["approved", "مقبول"],
                  ["rejected", "مرفوض"],
                  ["all", "الكل"],
                ] as const
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-2.5 py-1 font-bold transition-all ${
                    statusFilter === st ? "bg-card text-primary shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
          <div className="relative w-full sm:w-56">
            <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو المرجع..."
              className="h-8 pr-8 text-xs"
            />
          </div>
        </div>
      </div>

      {subTab === "requests" ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs text-right min-w-[780px]">
              <thead className="bg-muted/70 text-muted-foreground">
                <tr>
                  <th className="p-2.5 font-bold">العميل</th>
                  <th className="p-2.5 font-bold">الوسيلة</th>
                  <th className="p-2.5 font-bold">المبلغ (ج.م)</th>
                  <th className="p-2.5 font-bold">المرجع / المحوّل منه</th>
                  <th className="p-2.5 font-bold">التاريخ</th>
                  <th className="p-2.5 font-bold">الحالة / الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reqPag.paginatedItems.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="p-2.5">
                      <div className="font-bold text-foreground">{r.customer_name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono" dir="ltr">
                        {r.customer_email}
                      </div>
                      {r.customer_phone && (
                        <div className="text-[10px] text-muted-foreground font-mono">{r.customer_phone}</div>
                      )}
                    </td>
                    <td className="p-2.5 font-bold text-foreground whitespace-nowrap">
                      {METHOD_LABELS[r.method] || r.method}
                    </td>
                    <td className="p-2.5 font-mono font-black text-primary whitespace-nowrap">
                      {r.status === "pending" ? (
                        <Input
                          type="number"
                          step="0.01"
                          value={customAmounts[r.id] ?? String(r.amount_egp)}
                          onChange={(e) => setCustomAmounts((p) => ({ ...p, [r.id]: e.target.value }))}
                          className="h-8 w-24 font-mono text-xs"
                        />
                      ) : (
                        `${Number(r.approved_amount_egp ?? r.amount_egp).toFixed(2)} ج.م`
                      )}
                    </td>
                    <td className="p-2.5">
                      <div className="font-mono font-bold text-foreground">{r.reference}</div>
                      {r.note && <div className="text-[10px] text-muted-foreground mt-0.5">{r.note}</div>}
                    </td>
                    <td className="p-2.5 text-[11px] text-muted-foreground whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString("ar-EG")}
                    </td>
                    <td className="p-2.5">
                      {r.status === "pending" ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            disabled={busyId === r.id}
                            onClick={() => void handleReview(r, "approve")}
                            className="h-8 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold gap-1"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>إضافة الرصيد</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === r.id}
                            onClick={() => void handleReview(r, "reject")}
                            className="h-8 text-xs font-bold gap-1"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>رفض</span>
                          </Button>
                        </div>
                      ) : r.status === "approved" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/25 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                          <CheckCircle2 className="h-3 w-3" /> تمت الإضافة
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted border border-border px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                          <XCircle className="h-3 w-3" /> مرفوض
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {reqPag.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      {loading ? "جاري التحميل..." : "لا توجد طلبات إضافة رصيد حالياً."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination
            page={reqPag.page}
            totalPages={reqPag.totalPages}
            totalItems={reqPag.totalItems}
            startIndex={reqPag.startIndex}
            endIndex={reqPag.endIndex}
            pageSize={reqPag.pageSize}
            onPageChange={reqPag.setPage}
            onPageSizeChange={reqPag.setPageSize}
          />
        </>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs text-right min-w-[680px]">
              <thead className="bg-muted/70 text-muted-foreground">
                <tr>
                  <th className="p-2.5 font-bold">العميل</th>
                  <th className="p-2.5 font-bold">البريد / الهاتف</th>
                  <th className="p-2.5 font-bold">الرصيد الحالي</th>
                  <th className="p-2.5 font-bold">إضافة / تعديل رصيد (ج.م)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {custPag.paginatedItems.map((c) => (
                  <tr key={c.id} className="hover:bg-muted/30">
                    <td className="p-2.5 font-bold text-foreground">{c.full_name}</td>
                    <td className="p-2.5">
                      <div className="font-mono text-[11px] text-foreground" dir="ltr">
                        {c.email}
                      </div>
                      {c.phone && <div className="font-mono text-[10px] text-muted-foreground">{c.phone}</div>}
                    </td>
                    <td className="p-2.5 font-mono font-black text-primary">{c.balance_egp.toFixed(2)} ج.م</td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          step="1"
                          placeholder="مثال: 100"
                          value={creditInputs[c.id] || ""}
                          onChange={(e) => setCreditInputs((p) => ({ ...p, [c.id]: e.target.value }))}
                          className="h-8 w-28 font-mono text-xs"
                        />
                        <Button
                          size="sm"
                          disabled={busyId === c.id}
                          onClick={() => void handleManualCredit(c)}
                          className="h-8 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold gap-1"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>تحديث</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {custPag.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-muted-foreground">
                      لا يوجد عملاء مسجلون بعد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination
            page={custPag.page}
            totalPages={custPag.totalPages}
            totalItems={custPag.totalItems}
            startIndex={custPag.startIndex}
            endIndex={custPag.endIndex}
            pageSize={custPag.pageSize}
            onPageChange={custPag.setPage}
            onPageSizeChange={custPag.setPageSize}
          />
        </>
      )}
    </section>
  );
}
